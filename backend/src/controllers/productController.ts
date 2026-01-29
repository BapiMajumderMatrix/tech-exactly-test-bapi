import { Response } from 'express';
import { AuthenticatedRequest } from '../types';
import { Product } from '../models';
import { CustomError } from '../middleware/errorHandler';
import { asyncHandler } from '../middleware/errorHandler';
import { updateVariantStock, adjustVariantStock } from '../utils/stockUtils';

/**
 * Create a new product with variants
 */
export const createProduct = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { name, description, category, variants } = req.body;
    const tenantId = req.tenantId!;

    // Validate SKU uniqueness within product
    const skus = variants.map((v: any) => v.sku);
    const uniqueSkus = new Set(skus);
    if (skus.length !== uniqueSkus.size) {
      throw new CustomError('Duplicate SKU found in variants', 400);
    }

    // Check if any SKU already exists in tenant's products
    const existingProducts = await Product.find({
      tenantId,
      'variants.sku': { $in: skus },
    });

    if (existingProducts.length > 0) {
      const existingSkus = existingProducts
        .flatMap((p) => p.variants.map((v: any) => v.sku))
        .filter((sku) => skus.includes(sku));
      throw new CustomError(
        `SKU(s) already exist: ${existingSkus.join(', ')}`,
        409
      );
    }

    const product = await Product.create({
      tenantId,
      name,
      description,
      category,
      variants,
    });

    res.status(201).json({
      success: true,
      data: { product },
    });
  }
);

/**
 * Get products list with pagination and filtering
 */
export const getProducts = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 1000);
    const skip = (page - 1) * limit;
    const category = req.query.category as string;
    const search = req.query.search as string;
    const sortBy = (req.query.sortBy as string) || 'createdAt';
    const sortOrder = (req.query.sortOrder as string) === 'asc' ? 1 : -1;

    // Build query
    const query: any = { tenantId };
    if (category) {
      query.category = category;
    }
    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }

    // Build sort
    const sort: any = {};
    sort[sortBy] = sortOrder;

    // Get products and total count
    const [products, total] = await Promise.all([
      Product.find(query).sort(sort).skip(skip).limit(limit).lean(),
      Product.countDocuments(query),
    ]);

    // Calculate pagination info
    const pages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: {
        products,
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
 * Get single product by ID
 */
export const getProduct = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const productId = req.params.id;

    const product = await Product.findOne({
      _id: productId,
      tenantId,
    });

    if (!product) {
      throw new CustomError('Product not found', 404);
    }

    res.json({
      success: true,
      data: { product },
    });
  }
);

/**
 * Update product
 */
export const updateProduct = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const productId = req.params.id;
    const { name, description, category } = req.body;

    const product = await Product.findOneAndUpdate(
      { _id: productId, tenantId },
      { name, description, category },
      { new: true, runValidators: true }
    );

    if (!product) {
      throw new CustomError('Product not found', 404);
    }

    res.json({
      success: true,
      data: { product },
    });
  }
);

/**
 * Delete product
 */
export const deleteProduct = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const productId = req.params.id;

    const product = await Product.findOneAndDelete({
      _id: productId,
      tenantId,
    });

    if (!product) {
      throw new CustomError('Product not found', 404);
    }

    res.json({
      success: true,
      message: 'Product deleted successfully',
    });
  }
);

/**
 * Add variant to product
 */
export const addVariant = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const productId = req.params.id;
    const { sku, attributes, stock, price, cost } = req.body;

    const product = await Product.findOne({
      _id: productId,
      tenantId,
    });

    if (!product) {
      throw new CustomError('Product not found', 404);
    }

    // Check if SKU already exists in this product
    const existingVariant = product.variants.find((v: any) => v.sku === sku);
    if (existingVariant) {
      throw new CustomError('Variant with this SKU already exists', 409);
    }

    // Check if SKU exists in other products
    const existingProduct = await Product.findOne({
      tenantId,
      'variants.sku': sku,
    });

    if (existingProduct) {
      throw new CustomError('SKU already exists in another product', 409);
    }

    // Add variant
    product.variants.push({ sku, attributes, stock, price, cost });
    await product.save();

    res.status(201).json({
      success: true,
      data: { product },
    });
  }
);

/**
 * Update variant
 */
export const updateVariant = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const productId = req.params.id;
    const variantSku = req.params.sku;
    const { price, cost, attributes } = req.body;

    const product = await Product.findOne({
      _id: productId,
      tenantId,
    });

    if (!product) {
      throw new CustomError('Product not found', 404);
    }

    const variant = product.variants.find((v: any) => v.sku === variantSku);
    if (!variant) {
      throw new CustomError('Variant not found', 404);
    }

    // Update variant fields (cannot update SKU or stock via this endpoint)
    if (price !== undefined) variant.price = price;
    if (cost !== undefined) variant.cost = cost;
    if (attributes !== undefined) variant.attributes = attributes;

    await product.save();

    res.json({
      success: true,
      data: { product },
    });
  }
);

/**
 * Delete variant
 */
export const deleteVariant = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const productId = req.params.id;
    const variantSku = req.params.sku;

    const product = await Product.findOne({
      _id: productId,
      tenantId,
    });

    if (!product) {
      throw new CustomError('Product not found', 404);
    }

    if (product.variants.length === 1) {
      throw new CustomError('Cannot delete the last variant', 400);
    }

    const variantIndex = product.variants.findIndex(
      (v: any) => v.sku === variantSku
    );
    if (variantIndex === -1) {
      throw new CustomError('Variant not found', 404);
    }

    product.variants.splice(variantIndex, 1);
    await product.save();

    res.json({
      success: true,
      message: 'Variant deleted successfully',
      data: { product },
    });
  }
);

/**
 * Get variant stock
 */
export const getVariantStock = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const productId = req.params.id;
    const variantSku = req.params.sku;

    const product = await Product.findOne({
      _id: productId,
      tenantId,
    });

    if (!product) {
      throw new CustomError('Product not found', 404);
    }

    const variant = product.variants.find((v: any) => v.sku === variantSku);
    if (!variant) {
      throw new CustomError('Variant not found', 404);
    }

    res.json({
      success: true,
      data: {
        productId,
        variantSku,
        stock: variant.stock,
        variant,
      },
    });
  }
);

/**
 * Record stock movement
 */
export const recordStockMovement = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const productId = req.params.id;
    const variantSku = req.params.sku;
    const { type, quantity, reason, referenceId, referenceType } = req.body;
    const userId = req.user?.userId;

    const result = await updateVariantStock(
      tenantId,
      productId,
      variantSku,
      quantity,
      type,
      userId,
      reason,
      referenceId,
      referenceType
    );

    res.status(201).json({
      success: true,
      data: {
        product: result.product,
        movement: result.movement,
      },
    });
  }
);

/**
 * Get stock movement history
 */
export const getStockMovements = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const productId = req.params.id;
    const variantSku = req.params.sku;
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 1000);
    const skip = (page - 1) * limit;
    const type = req.query.type as string;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;

    // Build query
    const query: any = {
      tenantId,
      productId,
      variantSku,
    };

    if (type) {
      query.type = type;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const { StockMovement } = require('../models');
    const [movements, total] = await Promise.all([
      StockMovement.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'firstName lastName email')
        .lean(),
      StockMovement.countDocuments(query),
    ]);

    const pages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: {
        movements,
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
 * Adjust stock to specific value
 */
export const adjustStock = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const tenantId = req.tenantId!;
    const productId = req.params.id;
    const variantSku = req.params.sku;
    const { newStock, reason } = req.body;
    const userId = req.user?.userId;

    const result = await adjustVariantStock(
      tenantId,
      productId,
      variantSku,
      newStock,
      userId,
      reason
    );

    res.json({
      success: true,
      data: {
        product: result.product,
        movement: result.movement,
      },
    });
  }
);
