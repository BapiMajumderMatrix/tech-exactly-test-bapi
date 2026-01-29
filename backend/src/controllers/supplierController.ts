import { Response } from 'express';
import { AuthenticatedRequest } from '../types';
import { Supplier } from '../models';
import { CustomError } from '../middleware/errorHandler';
import { asyncHandler } from '../middleware/errorHandler';

/**
 * Create a new supplier
 */
export const createSupplier = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const { name, contactInfo, notes, isActive } = req.body;

    const supplier = await Supplier.create({
      tenantId,
      name,
      contactInfo: contactInfo || {},
      notes,
      isActive: isActive !== undefined ? isActive : true,
    });

    res.status(201).json({
      success: true,
      data: { supplier },
    });
  }
);

/**
 * Get suppliers list with pagination
 */
export const getSuppliers = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 1000);
    const skip = (page - 1) * limit;
    const isActive = req.query.isActive as string;

    // Build query
    const query: any = { tenantId };
    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    // Get suppliers and total count
    const [suppliers, total] = await Promise.all([
      Supplier.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Supplier.countDocuments(query),
    ]);

    const pages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: {
        suppliers,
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
 * Get single supplier by ID
 */
export const getSupplier = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const supplierId = req.params.id;

    const supplier = await Supplier.findOne({
      _id: supplierId,
      tenantId,
    });

    if (!supplier) {
      throw new CustomError('Supplier not found', 404);
    }

    res.json({
      success: true,
      data: { supplier },
    });
  }
);

/**
 * Update supplier
 */
export const updateSupplier = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const supplierId = req.params.id;
    const { name, contactInfo, notes, isActive } = req.body;

    const supplier = await Supplier.findOneAndUpdate(
      { _id: supplierId, tenantId },
      { name, contactInfo, notes, isActive },
      { new: true, runValidators: true }
    );

    if (!supplier) {
      throw new CustomError('Supplier not found', 404);
    }

    res.json({
      success: true,
      data: { supplier },
    });
  }
);

/**
 * Delete supplier
 */
export const deleteSupplier = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const supplierId = req.params.id;

    // Check if supplier has any purchase orders
    const { PurchaseOrder } = require('../models');
    const poCount = await PurchaseOrder.countDocuments({
      tenantId,
      supplierId,
    });

    if (poCount > 0) {
      throw new CustomError(
        'Cannot delete supplier with existing purchase orders',
        400
      );
    }

    const supplier = await Supplier.findOneAndDelete({
      _id: supplierId,
      tenantId,
    });

    if (!supplier) {
      throw new CustomError('Supplier not found', 404);
    }

    res.json({
      success: true,
      message: 'Supplier deleted successfully',
    });
  }
);

/**
 * Add or update supplier pricing
 */
export const addPricing = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const supplierId = req.params.id;
    const { productId, variantSku, price } = req.body;

    const supplier = await Supplier.findOne({
      _id: supplierId,
      tenantId,
    });

    if (!supplier) {
      throw new CustomError('Supplier not found', 404);
    }

    // Create pricing key (productId or productId:variantSku)
    const pricingKey = variantSku ? `${productId}:${variantSku}` : productId;

    // Update pricing map
    if (!supplier.pricing) {
      supplier.pricing = new Map();
    }
    supplier.pricing.set(pricingKey, price);
    await supplier.save();

    res.json({
      success: true,
      data: { supplier },
    });
  }
);

/**
 * Get supplier pricing
 */
export const getPricing = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const supplierId = req.params.id;

    const supplier = await Supplier.findOne({
      _id: supplierId,
      tenantId,
    });

    if (!supplier) {
      throw new CustomError('Supplier not found', 404);
    }

    // Convert Map to object for JSON response
    const pricing: any = {};
    if (supplier.pricing) {
      supplier.pricing.forEach((value, key) => {
        pricing[key] = value;
      });
    }

    res.json({
      success: true,
      data: { pricing },
    });
  }
);
