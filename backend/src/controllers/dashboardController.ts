import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthenticatedRequest } from '../types';
import { Product, StockMovement, PurchaseOrder, Order } from '../models';
import { PurchaseOrderStatus, OrderStatus } from '../types';
import { asyncHandler } from '../middleware/errorHandler';

// Helper function to convert string to ObjectId for aggregation
// MongoDB aggregation requires ObjectId type for proper matching
const toObjectId = (id: string): mongoose.Types.ObjectId => {
  return new mongoose.Types.ObjectId(id);
};

/**
 * Calculate total inventory value
 * Uses cost if available, otherwise uses price
 */
export const getInventoryValue = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;

    // Use aggregation pipeline for efficient calculation
    const result = await Product.aggregate([
      { $match: { tenantId: toObjectId(tenantId) } },
      {
        $unwind: '$variants',
      },
      {
        $project: {
          productName: '$name',
          variantSku: '$variants.sku',
          stock: '$variants.stock',
          cost: { $ifNull: ['$variants.cost', '$variants.price'] },
          value: {
            $multiply: [
              '$variants.stock',
              { $ifNull: ['$variants.cost', '$variants.price'] },
            ],
          },
        },
      },
      {
        $group: {
          _id: null,
          totalValue: { $sum: '$value' },
          totalItems: { $sum: 1 },
          items: {
            $push: {
              productName: '$productName',
              variantSku: '$variantSku',
              stock: '$stock',
              cost: '$cost',
              value: '$value',
            },
          },
        },
      },
    ]);

    const inventoryData = result[0] || {
      totalValue: 0,
      totalItems: 0,
      items: [],
    };

    res.json({
      success: true,
      data: {
        totalValue: inventoryData.totalValue,
        totalItems: inventoryData.totalItems,
        items: inventoryData.items,
      },
    });
  }
);

/**
 * Get low-stock alerts (considering pending Purchase Orders)
 */
export const getLowStockAlerts = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const threshold = parseInt(req.query.threshold as string) || 10; // Default threshold

    // Get all products with variants
    const products = await Product.find({ tenantId }).lean();

    // Get pending Purchase Orders to calculate incoming stock
    const pendingPOs = await PurchaseOrder.find({
      tenantId,
      status: { $in: [PurchaseOrderStatus.SENT, PurchaseOrderStatus.CONFIRMED] },
    }).lean();

    // Calculate incoming stock per variant from pending POs
    const incomingStock: Record<string, number> = {};
    for (const po of pendingPOs) {
      for (const item of po.items) {
        const key = `${item.productId}:${item.variantSku}`;
        const pendingQty = (item.quantity || 0) - (item.receivedQuantity || 0);
        incomingStock[key] = (incomingStock[key] || 0) + pendingQty;
      }
    }

    // Find low-stock items
    const lowStockItems: any[] = [];
    for (const product of products) {
      for (const variant of product.variants) {
        const key = `${product._id}:${variant.sku}`;
        const incoming = incomingStock[key] || 0;
        const totalAvailable = variant.stock + incoming;

        if (variant.stock < threshold) {
          lowStockItems.push({
            productId: product._id,
            productName: product.name,
            variantSku: variant.sku,
            currentStock: variant.stock,
            threshold,
            incomingStock: incoming,
            totalAvailable,
            isLowStock: totalAvailable < threshold,
          });
        }
      }
    }

    // Sort by stock level (lowest first)
    lowStockItems.sort((a, b) => a.currentStock - b.currentStock);

    res.json({
      success: true,
      data: {
        lowStockItems,
        count: lowStockItems.length,
      },
    });
  }
);

/**
 * Get top 5 sellers (last 30 days)
 */
export const getTopSellers = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const days = parseInt(req.query.days as string) || 30;
    const limit = parseInt(req.query.limit as string) || 5;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Aggregate completed orders from last 30 days
    const topSellers = await Order.aggregate([
      {
        $match: {
          tenantId: toObjectId(tenantId),
          status: OrderStatus.COMPLETED,
          createdAt: { $gte: startDate },
        },
      },
      { $unwind: '$items' },
      {
        $group: {
          _id: {
            productId: { $toString: '$items.productId' },
            variantSku: '$items.variantSku',
          },
          totalQuantity: { $sum: '$items.quantity' },
          totalRevenue: { $sum: { $multiply: ['$items.quantity', '$items.price'] } },
          orderCount: { $sum: 1 },
        },
      },
      {
        $addFields: {
          productIdObj: { $toObjectId: '$_id.productId' },
        },
      },
      {
        $lookup: {
          from: 'products',
          localField: 'productIdObj',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $project: {
          productId: '$_id.productId',
          productName: '$product.name',
          variantSku: '$_id.variantSku',
          totalQuantity: 1,
          totalRevenue: 1,
          orderCount: 1,
        },
      },
      { $sort: { totalQuantity: -1 } },
      { $limit: limit },
    ]);

    res.json({
      success: true,
      data: {
        topSellers,
        period: `${days} days`,
      },
    });
  }
);

/**
 * Get stock movement graph data (last 7 days)
 */
export const getStockMovements = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const days = parseInt(req.query.days as string) || 7;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0); // Start of day

    // Aggregate stock movements by day and type
    const movements = await StockMovement.aggregate([
      {
        $match: {
          tenantId: toObjectId(tenantId),
          createdAt: { $gte: startDate },
        },
      },
      {
        $project: {
          date: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt',
            },
          },
          type: '$type',
          quantity: '$quantity',
        },
      },
      {
        $group: {
          _id: {
            date: '$date',
            type: '$type',
          },
          count: { $sum: 1 },
          totalQuantity: { $sum: '$quantity' },
        },
      },
      {
        $group: {
          _id: '$_id.date',
          movements: {
            $push: {
              type: '$_id.type',
              count: '$count',
              totalQuantity: '$totalQuantity',
            },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Format for Chart.js (fill missing days with zeros)
    const formattedData: any = {
      labels: [],
      datasets: {
        purchase: [],
        sale: [],
        return: [],
        adjustment: [],
      },
    };

    // Generate all dates in range
    const dates: string[] = [];
    for (let i = 0; i < days; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      dates.push(date.toISOString().split('T')[0]);
    }

    // Initialize all dates with zeros
    dates.forEach((date) => {
      formattedData.labels.push(date);
      formattedData.datasets.purchase.push(0);
      formattedData.datasets.sale.push(0);
      formattedData.datasets.return.push(0);
      formattedData.datasets.adjustment.push(0);
    });

    // Fill in actual data
    movements.forEach((movement) => {
      const dateIndex = dates.indexOf(movement._id);
      if (dateIndex !== -1) {
        movement.movements.forEach((m: any) => {
          const type = m.type.toLowerCase();
          if (formattedData.datasets[type]) {
            formattedData.datasets[type][dateIndex] = m.count;
          }
        });
      }
    });

    res.json({
      success: true,
      data: {
        movements: formattedData,
        period: `${days} days`,
      },
    });
  }
);

/**
 * Get dashboard summary (all metrics in one call)
 */
export const getDashboardSummary = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;

    // Run all queries in parallel for better performance
    const [
      inventoryValueResult,
      lowStockResult,
      topSellersResult,
      stockMovementsResult,
    ] = await Promise.all([
      // Inventory value
      Product.aggregate([
        { $match: { tenantId: toObjectId(tenantId) } },
        { $unwind: '$variants' },
        {
          $group: {
            _id: null,
            totalValue: {
              $sum: {
                $multiply: [
                  '$variants.stock',
                  { $ifNull: ['$variants.cost', '$variants.price'] },
                ],
              },
            },
          },
        },
      ]),
      // Low stock count (quick version)
      Product.aggregate([
        { $match: { tenantId: toObjectId(tenantId) } },
        { $unwind: '$variants' },
        {
          $match: {
            'variants.stock': { $lt: 10 }, // Default threshold
          },
        },
        { $count: 'count' },
      ]),
      // Top sellers (simplified) - count orders before unwinding items
      Order.aggregate([
        {
          $match: {
            tenantId: toObjectId(tenantId),
            status: OrderStatus.COMPLETED,
            createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
          },
        },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            orders: { $push: '$$ROOT' },
          },
        },
        { $unwind: '$orders' },
        { $unwind: '$orders.items' },
        {
          $group: {
            _id: null,
            totalOrders: { $first: '$totalOrders' },
            totalRevenue: {
              $sum: { $multiply: ['$orders.items.quantity', '$orders.items.price'] },
            },
          },
        },
      ]),
      // Recent stock movements count
      StockMovement.countDocuments({
        tenantId,
        createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      }),
    ]);

    const summary = {
      inventoryValue: inventoryValueResult[0]?.totalValue || 0,
      lowStockCount: lowStockResult[0]?.count || 0,
      totalRevenue: topSellersResult[0]?.totalRevenue || 0,
      totalOrders: topSellersResult[0]?.totalOrders || 0,
      recentMovements: stockMovementsResult,
    };

    res.json({
      success: true,
      data: { summary },
    });
  }
);
