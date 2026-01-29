import express from 'express';
import {
  createPurchaseOrder,
  getPurchaseOrders,
  getPurchaseOrder,
  updatePurchaseOrder,
  updatePOStatus,
  receivePurchaseOrder,
  deletePurchaseOrder,
} from '../controllers/purchaseOrderController';
import {
  validateCreatePurchaseOrder,
  validateUpdatePurchaseOrder,
  validateUpdatePOStatus,
  validateReceivePO,
  validatePOId,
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
 * @route   POST /api/purchase-orders
 * @desc    Create a new purchase order
 * @access  Private (Owner/Manager)
 */
router.post(
  '/',
  requireOwnerOrManager,
  validateCreatePurchaseOrder,
  validate,
  createPurchaseOrder
);

/**
 * @route   GET /api/purchase-orders
 * @desc    Get purchase orders list with pagination
 * @access  Private
 */
router.get('/', validatePagination, validate, getPurchaseOrders);

/**
 * @route   GET /api/purchase-orders/:id
 * @desc    Get single purchase order by ID
 * @access  Private
 */
router.get('/:id', validatePOId, validate, getPurchaseOrder);

/**
 * @route   PUT /api/purchase-orders/:id
 * @desc    Update purchase order (only Draft status)
 * @access  Private (Owner/Manager)
 */
router.put(
  '/:id',
  requireOwnerOrManager,
  validatePOId,
  validateUpdatePurchaseOrder,
  validate,
  updatePurchaseOrder
);

/**
 * @route   PUT /api/purchase-orders/:id/status
 * @desc    Update purchase order status
 * @access  Private (Owner/Manager)
 */
router.put(
  '/:id/status',
  requireOwnerOrManager,
  validatePOId,
  validateUpdatePOStatus,
  validate,
  updatePOStatus
);

/**
 * @route   POST /api/purchase-orders/:id/receive
 * @desc    Receive purchase order (partial or full)
 * @access  Private (Owner/Manager)
 */
router.post(
  '/:id/receive',
  requireOwnerOrManager,
  validatePOId,
  validateReceivePO,
  validate,
  receivePurchaseOrder
);

/**
 * @route   DELETE /api/purchase-orders/:id
 * @desc    Delete purchase order (only Draft status)
 * @access  Private (Owner/Manager)
 */
router.delete(
  '/:id',
  requireOwnerOrManager,
  validatePOId,
  validate,
  deletePurchaseOrder
);

export default router;
