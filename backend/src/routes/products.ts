import express from 'express';
import {
  createProduct,
  getProducts,
  getProduct,
  updateProduct,
  deleteProduct,
  addVariant,
  updateVariant,
  deleteVariant,
  getVariantStock,
  recordStockMovement,
  getStockMovements,
  adjustStock,
} from '../controllers/productController';
import {
  validateCreateProduct,
  validateUpdateProduct,
  validateAddVariant,
  validateUpdateVariant,
  validateStockMovement,
  validateStockAdjustment,
  validatePagination,
  validateProductId,
  validateVariantSku,
} from '../middleware/productValidation';
import { validate } from '../middleware/validation';
import { authenticateToken } from '../middleware/authMiddleware';
import { tenantMiddleware } from '../middleware/tenantMiddleware';
import { requireOwnerOrManager } from '../middleware/rbacMiddleware';

const router = express.Router();

// All routes require authentication and tenant context
router.use(authenticateToken);
router.use(tenantMiddleware);

/**
 * @route   POST /api/products
 * @desc    Create a new product with variants
 * @access  Private (Owner/Manager)
 */
router.post(
  '/',
  requireOwnerOrManager,
  validateCreateProduct,
  validate,
  createProduct
);

/**
 * @route   GET /api/products
 * @desc    Get products list with pagination and filtering
 * @access  Private
 */
router.get('/', validatePagination, validate, getProducts);

/**
 * @route   GET /api/products/:id
 * @desc    Get single product by ID
 * @access  Private
 */
router.get('/:id', validateProductId, validate, getProduct);

/**
 * @route   PUT /api/products/:id
 * @desc    Update product
 * @access  Private (Owner/Manager)
 */
router.put(
  '/:id',
  requireOwnerOrManager,
  validateProductId,
  validateUpdateProduct,
  validate,
  updateProduct
);

/**
 * @route   DELETE /api/products/:id
 * @desc    Delete product
 * @access  Private (Owner/Manager)
 */
router.delete(
  '/:id',
  requireOwnerOrManager,
  validateProductId,
  validate,
  deleteProduct
);

/**
 * @route   POST /api/products/:id/variants
 * @desc    Add variant to product
 * @access  Private (Owner/Manager)
 */
router.post(
  '/:id/variants',
  requireOwnerOrManager,
  validateProductId,
  validateAddVariant,
  validate,
  addVariant
);

/**
 * @route   PUT /api/products/:id/variants/:sku
 * @desc    Update variant
 * @access  Private (Owner/Manager)
 */
router.put(
  '/:id/variants/:sku',
  requireOwnerOrManager,
  validateProductId,
  validateVariantSku,
  validateUpdateVariant,
  validate,
  updateVariant
);

/**
 * @route   DELETE /api/products/:id/variants/:sku
 * @desc    Delete variant
 * @access  Private (Owner/Manager)
 */
router.delete(
  '/:id/variants/:sku',
  requireOwnerOrManager,
  validateProductId,
  validateVariantSku,
  validate,
  deleteVariant
);

/**
 * @route   GET /api/products/:id/variants/:sku/stock
 * @desc    Get variant stock level
 * @access  Private
 */
router.get(
  '/:id/variants/:sku/stock',
  validateProductId,
  validateVariantSku,
  validate,
  getVariantStock
);

/**
 * @route   POST /api/products/:id/variants/:sku/stock/movements
 * @desc    Record stock movement
 * @access  Private (Owner/Manager)
 */
router.post(
  '/:id/variants/:sku/stock/movements',
  requireOwnerOrManager,
  validateProductId,
  validateVariantSku,
  validateStockMovement,
  validate,
  recordStockMovement
);

/**
 * @route   GET /api/products/:id/variants/:sku/stock/movements
 * @desc    Get stock movement history for variant
 * @access  Private
 */
router.get(
  '/:id/variants/:sku/stock/movements',
  validateProductId,
  validateVariantSku,
  validatePagination,
  validate,
  getStockMovements
);

/**
 * @route   POST /api/products/:id/variants/:sku/stock/adjust
 * @desc    Adjust stock to specific value
 * @access  Private (Owner/Manager)
 */
router.post(
  '/:id/variants/:sku/stock/adjust',
  requireOwnerOrManager,
  validateProductId,
  validateVariantSku,
  validateStockAdjustment,
  validate,
  adjustStock
);

export default router;
