import { Response } from 'express';
import { AuthenticatedRequest } from '../types';
import { PurchaseOrder, Supplier, Product } from '../models';
import { PurchaseOrderStatus, StockMovementType } from '../types';
import { CustomError } from '../middleware/errorHandler';
import { asyncHandler } from '../middleware/errorHandler';
import { updateVariantStock } from '../utils/stockUtils';
import { socketEmitter } from '../socket/eventEmitter';

/**
 * Create a new purchase order
 */
export const createPurchaseOrder = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const { supplierId, items, notes } = req.body;
    const userId = req.user?.userId;

    // Verify supplier exists and belongs to tenant
    const supplier = await Supplier.findOne({
      _id: supplierId,
      tenantId,
    });

    if (!supplier) {
      throw new CustomError('Supplier not found', 404);
    }

    // Verify all products and variants exist
    for (const item of items) {
      const product = await Product.findOne({
        _id: item.productId,
        tenantId,
      });

      if (!product) {
        throw new CustomError(`Product ${item.productId} not found`, 404);
      }

      const variant = product.variants.find((v: any) => v.sku === item.variantSku);
      if (!variant) {
        throw new CustomError(
          `Variant ${item.variantSku} not found in product ${item.productId}`,
          404
        );
      }
    }

    // Create purchase order
    const purchaseOrder = await PurchaseOrder.create({
      tenantId,
      supplierId,
      status: PurchaseOrderStatus.DRAFT,
      items,
      notes,
      createdBy: userId,
    });

    res.status(201).json({
      success: true,
      data: { purchaseOrder },
    });
  }
);

/**
 * Get purchase orders list with pagination
 */
export const getPurchaseOrders = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 1000);
    const skip = (page - 1) * limit;
    const status = req.query.status as string;
    const supplierId = req.query.supplierId as string;

    // Build query
    const query: any = { tenantId };
    if (status) {
      query.status = status;
    }
    if (supplierId) {
      query.supplierId = supplierId;
    }

    // Get purchase orders and total count
    const [purchaseOrders, total] = await Promise.all([
      PurchaseOrder.find(query)
        .populate('supplierId', 'name')
        .populate('createdBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PurchaseOrder.countDocuments(query),
    ]);

    const pages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: {
        purchaseOrders,
        pagination: {
          page,
          limit,
          total,
          pages,
        },
      },
    });
  }
);

/**
 * Get single purchase order by ID
 */
export const getPurchaseOrder = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const poId = req.params.id;

    const purchaseOrder = await PurchaseOrder.findOne({
      _id: poId,
      tenantId,
    })
      .populate('supplierId', 'name contactInfo')
      .populate('createdBy', 'firstName lastName email')
      .populate('items.productId', 'name');

    if (!purchaseOrder) {
      throw new CustomError('Purchase order not found', 404);
    }

    res.json({
      success: true,
      data: { purchaseOrder },
    });
  }
);

/**
 * Update purchase order
 */
export const updatePurchaseOrder = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const poId = req.params.id;
    const { items, notes } = req.body;

    const purchaseOrder = await PurchaseOrder.findOne({
      _id: poId,
      tenantId,
    });

    if (!purchaseOrder) {
      throw new CustomError('Purchase order not found', 404);
    }

    // Can only update Draft POs
    if (purchaseOrder.status !== PurchaseOrderStatus.DRAFT) {
      throw new CustomError(
        'Can only update purchase orders with Draft status',
        400
      );
    }

    // If items are provided, validate them
    if (items) {
      for (const item of items) {
        const product = await Product.findOne({
          _id: item.productId,
          tenantId,
        });

        if (!product) {
          throw new CustomError(`Product ${item.productId} not found`, 404);
        }

        const variant = product.variants.find((v: any) => v.sku === item.variantSku);
        if (!variant) {
          throw new CustomError(
            `Variant ${item.variantSku} not found in product ${item.productId}`,
            404
          );
        }
      }

      purchaseOrder.items = items;
    }

    if (notes !== undefined) {
      purchaseOrder.notes = notes;
    }

    await purchaseOrder.save();

    res.json({
      success: true,
      data: { purchaseOrder },
    });
  }
);

/**
 * Update purchase order status
 */
export const updatePOStatus = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const poId = req.params.id;
    const { status } = req.body;

    const purchaseOrder = await PurchaseOrder.findOne({
      _id: poId,
      tenantId,
    });

    if (!purchaseOrder) {
      throw new CustomError('Purchase order not found', 404);
    }

    // Validate status transition
    const validTransitions: Record<string, string[]> = {
      [PurchaseOrderStatus.DRAFT]: [PurchaseOrderStatus.SENT],
      [PurchaseOrderStatus.SENT]: [PurchaseOrderStatus.CONFIRMED, PurchaseOrderStatus.DRAFT],
      [PurchaseOrderStatus.CONFIRMED]: [PurchaseOrderStatus.RECEIVED, PurchaseOrderStatus.SENT],
      [PurchaseOrderStatus.RECEIVED]: [], // Cannot change from Received
    };

    const allowedStatuses = validTransitions[purchaseOrder.status] || [];
    if (!allowedStatuses.includes(status)) {
      throw new CustomError(
        `Cannot change status from ${purchaseOrder.status} to ${status}`,
        400
      );
    }

    const previousStatus = purchaseOrder.status;
    purchaseOrder.status = status as PurchaseOrderStatus;
    await purchaseOrder.save();

    // Emit socket event for PO status update (only in non-test environments)
    if (process.env.NODE_ENV !== 'test') {
      try {
        socketEmitter.emitPOStatusUpdate(tenantId, {
          poId: purchaseOrder._id.toString(),
          previousStatus,
          newStatus: status,
          supplierId: purchaseOrder.supplierId.toString(),
        });
      } catch (socketError) {
        console.error('Failed to emit PO status update event:', socketError);
      }
    }

    res.json({
      success: true,
      data: { purchaseOrder },
    });
  }
);

/**
 * Receive purchase order (partial or full)
 */
export const receivePurchaseOrder = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const poId = req.params.id;
    const { items } = req.body;
    const userId = req.user?.userId;

    const purchaseOrder = await PurchaseOrder.findOne({
      _id: poId,
      tenantId,
    });

    if (!purchaseOrder) {
      throw new CustomError('Purchase order not found', 404);
    }

    // Can only receive Confirmed POs
    if (purchaseOrder.status !== PurchaseOrderStatus.CONFIRMED) {
      throw new CustomError(
        'Can only receive purchase orders with Confirmed status',
        400
      );
    }

    // Process each received item
    const stockMovements: any[] = [];

    for (const receivedItem of items) {
      // Find corresponding PO item
      const poItem = purchaseOrder.items.find(
        (item: any) =>
          item.productId.toString() === receivedItem.productId &&
          item.variantSku === receivedItem.variantSku
      );

      if (!poItem) {
        throw new CustomError(
          `Item ${receivedItem.productId}:${receivedItem.variantSku} not found in purchase order`,
          404
        );
      }

      const receivedQuantity = receivedItem.receivedQuantity || 0;
      const actualPrice = receivedItem.actualPrice || poItem.expectedPrice;

      // Update received quantity (accumulate if receiving multiple times)
      if (!poItem.receivedQuantity) {
        poItem.receivedQuantity = 0;
      }
      poItem.receivedQuantity += receivedQuantity;

      // Update actual price if provided
      if (receivedItem.actualPrice !== undefined) {
        poItem.actualPrice = actualPrice;
      }

      // Update stock if quantity > 0
      if (receivedQuantity > 0) {
        try {
          const result = await updateVariantStock(
            tenantId,
            receivedItem.productId,
            receivedItem.variantSku,
            receivedQuantity,
            StockMovementType.PURCHASE,
            userId,
            `Purchase order ${poId} receipt`,
            poId,
            'PurchaseOrder'
          );
          stockMovements.push(result.movement);
        } catch (error: any) {
          throw new CustomError(
            `Failed to update stock for ${receivedItem.variantSku}: ${error.message}`,
            400
          );
        }
      }
    }

    // Check if all items are fully received
    const allReceived = purchaseOrder.items.every(
      (item: any) => item.receivedQuantity >= item.quantity
    );

    if (allReceived) {
      purchaseOrder.status = PurchaseOrderStatus.RECEIVED;
      purchaseOrder.receivedAt = new Date();
    }

    await purchaseOrder.save();

    // Emit socket event for PO received (only in non-test environments)
    if (process.env.NODE_ENV !== 'test') {
      try {
        socketEmitter.emitPOReceived(tenantId, {
          poId: purchaseOrder._id.toString(),
          supplierId: purchaseOrder.supplierId.toString(),
          itemsReceived: items.length,
        });
      } catch (socketError) {
        console.error('Failed to emit PO received event:', socketError);
      }
    }

    res.json({
      success: true,
      data: {
        purchaseOrder,
        stockMovements,
      },
    });
  }
);

/**
 * Delete purchase order
 */
export const deletePurchaseOrder = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const poId = req.params.id;

    const purchaseOrder = await PurchaseOrder.findOne({
      _id: poId,
      tenantId,
    });

    if (!purchaseOrder) {
      throw new CustomError('Purchase order not found', 404);
    }

    // Can only delete Draft POs
    if (purchaseOrder.status !== PurchaseOrderStatus.DRAFT) {
      throw new CustomError(
        'Can only delete purchase orders with Draft status',
        400
      );
    }

    await PurchaseOrder.findByIdAndDelete(poId);

    res.json({
      success: true,
      message: 'Purchase order deleted successfully',
    });
  }
);
