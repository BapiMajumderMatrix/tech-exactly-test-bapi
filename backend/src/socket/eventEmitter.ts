import { Server as SocketServer } from 'socket.io';

/**
 * Socket.io event emitter utility
 * Provides methods to emit events to tenant-specific rooms
 */
class SocketEventEmitter {
  private io: SocketServer | null = null;

  /**
   * Initialize with Socket.io server instance
   */
  initialize(io: SocketServer) {
    this.io = io;
  }

  /**
   * Emit event to a specific tenant room
   */
  private emitToTenant(tenantId: string, event: string, data: any) {
    if (!this.io) {
      console.warn('Socket.io not initialized. Event not emitted:', event);
      return;
    }

    const tenantRoom = `tenant:${tenantId}`;
    this.io.to(tenantRoom).emit(event, data);
    console.log(`📡 Emitted ${event} to ${tenantRoom}`);
  }

  /**
   * Emit stock update event
   */
  emitStockUpdate(tenantId: string, data: {
    productId: string;
    variantSku: string;
    previousStock: number;
    newStock: number;
    movementType: string;
  }) {
    this.emitToTenant(tenantId, 'stock-updated', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Emit new order event
   */
  emitOrderCreated(tenantId: string, data: {
    orderId: string;
    userId: string;
    status: string;
    totalAmount: number;
    itemCount: number;
  }) {
    this.emitToTenant(tenantId, 'order-created', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Emit order status update event
   */
  emitOrderStatusUpdate(tenantId: string, data: {
    orderId: string;
    previousStatus: string;
    newStatus: string;
  }) {
    this.emitToTenant(tenantId, 'order-status-updated', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Emit Purchase Order status update event
   */
  emitPOStatusUpdate(tenantId: string, data: {
    poId: string;
    previousStatus: string;
    newStatus: string;
    supplierId: string;
  }) {
    this.emitToTenant(tenantId, 'po-status-updated', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Emit Purchase Order received event
   */
  emitPOReceived(tenantId: string, data: {
    poId: string;
    supplierId: string;
    itemsReceived: number;
  }) {
    this.emitToTenant(tenantId, 'po-received', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Emit low stock alert event
   */
  emitLowStockAlert(tenantId: string, data: {
    productId: string;
    productName: string;
    variantSku: string;
    currentStock: number;
    threshold: number;
  }) {
    this.emitToTenant(tenantId, 'low-stock-alert', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }
}

// Export singleton instance
export const socketEmitter = new SocketEventEmitter();
