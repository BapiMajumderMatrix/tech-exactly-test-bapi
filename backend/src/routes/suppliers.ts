import express from 'express';
import {
  createSupplier,
  getSuppliers,
  getSupplier,
  updateSupplier,
  deleteSupplier,
  addPricing,
  getPricing,
} from '../controllers/supplierController';
import {
  validateCreateSupplier,
  validateUpdateSupplier,
  validateAddPricing,
  validateSupplierId,
  validatePagination,
} from '../middleware/supplierValidation';
import { validate } from '../middleware/validation';
import { authenticateToken } from '../middleware/authMiddleware';
import { tenantMiddleware } from '../middleware/tenantMiddleware';
import { requireOwnerOrManager } from '../middleware/rbacMiddleware';

const router = express.Router();

// All routes require authentication and tenant context
router.use(authenticateToken);
router.use(tenantMiddleware);

/**
 * @route   POST /api/suppliers
 * @desc    Create a new supplier
 * @access  Private (Owner/Manager)
 */
router.post(
  '/',
  requireOwnerOrManager,
  validateCreateSupplier,
  validate,
  createSupplier
);

/**
 * @route   GET /api/suppliers
 * @desc    Get suppliers list with pagination
 * @access  Private
 */
router.get('/', validatePagination, validate, getSuppliers);

/**
 * @route   GET /api/suppliers/:id
 * @desc    Get single supplier by ID
 * @access  Private
 */
router.get('/:id', validateSupplierId, validate, getSupplier);

/**
 * @route   PUT /api/suppliers/:id
 * @desc    Update supplier
 * @access  Private (Owner/Manager)
 */
router.put(
  '/:id',
  requireOwnerOrManager,
  validateSupplierId,
  validateUpdateSupplier,
  validate,
  updateSupplier
);

/**
 * @route   DELETE /api/suppliers/:id
 * @desc    Delete supplier
 * @access  Private (Owner/Manager)
 */
router.delete(
  '/:id',
  requireOwnerOrManager,
  validateSupplierId,
  validate,
  deleteSupplier
);

/**
 * @route   POST /api/suppliers/:id/pricing
 * @desc    Add or update supplier pricing
 * @access  Private (Owner/Manager)
 */
router.post(
  '/:id/pricing',
  requireOwnerOrManager,
  validateSupplierId,
  validateAddPricing,
  validate,
  addPricing
);

/**
 * @route   GET /api/suppliers/:id/pricing
 * @desc    Get supplier pricing
 * @access  Private
 */
router.get('/:id/pricing', validateSupplierId, validate, getPricing);

export default router;
