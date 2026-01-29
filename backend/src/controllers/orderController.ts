import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthenticatedRequest } from '../types';
import { Order, Product } from '../models';
import { OrderStatus, StockMovementType } from '../types';
import { CustomError } from '../middleware/errorHandler';
import { asyncHandler } from '../middleware/errorHandler';
import { updateVariantStock } from '../utils/stockUtils';
import { socketEmitter } from '../socket/eventEmitter';

/**
 * Create a new order with stock deduction
 */
export const createOrder = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const userId = req.user?.userId!;
    const { items, notes } = req.body;

    // Validate all products and variants exist, and check stock availability
    const stockChecks: Array<{
      product: any;
      variant: any;
      item: any;
      availableStock: number;
    }> = [];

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

      // Check stock availability
      if (variant.stock < item.quantity) {
        throw new CustomError(
          `Insufficient stock for variant ${item.variantSku}. Available: ${variant.stock}, Requested: ${item.quantity}`,
          400
        );
      }

      stockChecks.push({
        product,
        variant,
        item,
        availableStock: variant.stock,
      });
    }

    // Create order and deduct stock atomically
    const useTransaction = process.env.NODE_ENV !== 'test';
    let order: any;
    const stockMovements: any[] = [];

    if (useTransaction) {
      const session = await mongoose.startSession();
      try {
        session.startTransaction();

        // Create order
        order = await Order.create(
          [
            {
              tenantId,
              userId,
              status: OrderStatus.PENDING,
              items,
              notes,
            },
          ],
          { session }
        );

        // Deduct stock for each item
        for (const check of stockChecks) {
          try {
            const result = await updateVariantStock(
              tenantId,
              check.item.productId,
              check.item.variantSku,
              -check.item.quantity, // Negative for sale
              StockMovementType.SALE,
              userId,
              `Order ${order[0]._id} creation`,
              order[0]._id.toString(),
              'Order'
            );
            stockMovements.push(result.movement);
          } catch (error: any) {
            // If stock update fails, abort transaction
            throw new CustomError(
              `Failed to update stock for ${check.item.variantSku}: ${error.message}`,
              400
            );
          }
        }

        await session.commitTransaction();
        order = order[0];
      } catch (error: any) {
        await session.abortTransaction();
        throw error;
      } finally {
        session.endSession();
      }
    } else {
      // Non-transactional path for tests
      order = await Order.create({
        tenantId,
        userId,
        status: OrderStatus.PENDING,
        items,
        notes,
      });

      // Deduct stock for each item
      for (const check of stockChecks) {
        try {
          const result = await updateVariantStock(
            tenantId,
            check.item.productId,
            check.item.variantSku,
            -check.item.quantity,
            StockMovementType.SALE,
            userId,
            `Order ${order._id} creation`,
            order._id.toString(),
            'Order'
          );
          stockMovements.push(result.movement);
        } catch (error: any) {
          // If stock update fails, delete the order
          await Order.findByIdAndDelete(order._id);
          throw new CustomError(
            `Failed to update stock for ${check.item.variantSku}: ${error.message}`,
            400
          );
        }
      }
    }

    // Emit socket event for new order (only in non-test environments)
    if (process.env.NODE_ENV !== 'test') {
      try {
        socketEmitter.emitOrderCreated(tenantId, {
          orderId: order._id.toString(),
          userId,
          status: order.status,
          totalAmount: order.totalAmount,
          itemCount: order.items.length,
        });
      } catch (socketError) {
        console.error('Failed to emit order created event:', socketError);
      }
    }

    res.status(201).json({
      success: true,
      data: { order, stockMovements },
    });
  }
);

/**
 * Get orders list with pagination
 */
export const getOrders = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 1000);
    const skip = (page - 1) * limit;
    const status = req.query.status as string;
    const userId = req.query.userId as string;

    // Build query
    const query: any = { tenantId };
    if (status) {
      query.status = status;
    }
    if (userId) {
      query.userId = userId;
    }

    // Get orders and total count
    const [orders, total] = await Promise.all([
      Order.find(query)
        .populate('userId', 'firstName lastName email')
        .populate('items.productId', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(query),
    ]);

    const pages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: {
        orders,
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
 * Get single order by ID
 */
export const getOrder = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const orderId = req.params.id;

    const order = await Order.findOne({
      _id: orderId,
      tenantId,
    })
      .populate('userId', 'firstName lastName email')
      .populate('items.productId', 'name variants');

    if (!order) {
      throw new CustomError('Order not found', 404);
    }

    res.json({
      success: true,
      data: { order },
    });
  }
);

/**
 * Update order (only Pending orders can be updated)
 */
export const updateOrder = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const orderId = req.params.id;
    const { items, notes } = req.body;

    const order = await Order.findOne({
      _id: orderId,
      tenantId,
    });

    if (!order) {
      throw new CustomError('Order not found', 404);
    }

    // Can only update Pending orders
    if (order.status !== OrderStatus.PENDING) {
      throw new CustomError(
        'Can only update orders with Pending status',
        400
      );
    }

    // If items are provided, validate them and handle stock changes
    if (items) {
      // First, restore stock for old items
      for (const oldItem of order.items) {
        await updateVariantStock(
          tenantId,
          oldItem.productId.toString(),
          oldItem.variantSku,
          oldItem.quantity, // Restore stock
          StockMovementType.RETURN,
          req.user?.userId,
          `Order ${orderId} update - restoring old items`,
          orderId,
          'Order'
        );
      }

      // Validate new items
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

        // Check stock availability (including restored stock from old items)
        const currentProduct = await Product.findOne({
          _id: item.productId,
          tenantId,
        });
        const currentVariant = currentProduct?.variants.find(
          (v: any) => v.sku === item.variantSku
        );

        if (!currentVariant || currentVariant.stock < item.quantity) {
          throw new CustomError(
            `Insufficient stock for variant ${item.variantSku}. Available: ${currentVariant?.stock || 0}, Requested: ${item.quantity}`,
            400
          );
        }
      }

      // Deduct stock for new items
      for (const item of items) {
        await updateVariantStock(
          tenantId,
          item.productId,
          item.variantSku,
          -item.quantity,
          StockMovementType.SALE,
          req.user?.userId,
          `Order ${orderId} update - deducting new items`,
          orderId,
          'Order'
        );
      }

      order.items = items;
    }

    if (notes !== undefined) {
      order.notes = notes;
    }

    await order.save();

    res.json({
      success: true,
      data: { order },
    });
  }
);

/**
 * Update order status
 */
export const updateOrderStatus = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const orderId = req.params.id;
    const { status } = req.body;

    const order = await Order.findOne({
      _id: orderId,
      tenantId,
    });

    if (!order) {
      throw new CustomError('Order not found', 404);
    }

    // Validate status transition
    const validTransitions: Record<string, string[]> = {
      [OrderStatus.PENDING]: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
      [OrderStatus.PROCESSING]: [OrderStatus.COMPLETED, OrderStatus.CANCELLED],
      [OrderStatus.COMPLETED]: [], // Cannot change from Completed
      [OrderStatus.CANCELLED]: [], // Cannot change from Cancelled
    };

    const allowedStatuses = validTransitions[order.status] || [];
    if (!allowedStatuses.includes(status)) {
      throw new CustomError(
        `Cannot change status from ${order.status} to ${status}`,
        400
      );
    }

    const previousStatus = order.status;
    order.status = status as OrderStatus;
    await order.save();

    // Emit socket event for order status update (only in non-test environments)
    if (process.env.NODE_ENV !== 'test') {
      try {
        socketEmitter.emitOrderStatusUpdate(tenantId, {
          orderId: order._id.toString(),
          previousStatus,
          newStatus: status,
        });
      } catch (socketError) {
        console.error('Failed to emit order status update event:', socketError);
      }
    }

    res.json({
      success: true,
      data: { order },
    });
  }
);

/**
 * Cancel order and restore stock
 */
export const cancelOrder = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const orderId = req.params.id;

    const order = await Order.findOne({
      _id: orderId,
      tenantId,
    });

    if (!order) {
      throw new CustomError('Order not found', 404);
    }

    // Can only cancel Pending or Processing orders
    if (
      order.status !== OrderStatus.PENDING &&
      order.status !== OrderStatus.PROCESSING
    ) {
      throw new CustomError(
        'Can only cancel orders with Pending or Processing status',
        400
      );
    }

    // Restore stock for all items
    const stockMovements: any[] = [];
    for (const item of order.items) {
      try {
        const result = await updateVariantStock(
          tenantId,
          item.productId.toString(),
          item.variantSku,
          item.quantity, // Restore stock
          StockMovementType.RETURN,
          req.user?.userId,
          `Order ${orderId} cancellation`,
          orderId,
          'Order'
        );
        stockMovements.push(result.movement);
      } catch (error: any) {
        throw new CustomError(
          `Failed to restore stock for ${item.variantSku}: ${error.message}`,
          400
        );
      }
    }

    // Update order status
    order.status = OrderStatus.CANCELLED;
    await order.save();

    res.json({
      success: true,
      data: { order, stockMovements },
    });
  }
);

/**
 * Delete order (only Cancelled orders can be deleted)
 */
export const deleteOrder = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const orderId = req.params.id;

    const order = await Order.findOne({
      _id: orderId,
      tenantId,
    });

    if (!order) {
      throw new CustomError('Order not found', 404);
    }

    // Can only delete Cancelled orders
    if (order.status !== OrderStatus.CANCELLED) {
      throw new CustomError(
        'Can only delete orders with Cancelled status',
        400
      );
    }

    await Order.findByIdAndDelete(orderId);

    res.json({
      success: true,
      message: 'Order deleted successfully',
    });
  }
);
