import express from 'express';
import {
  createOrder,
  getOrders,
  getOrder,
  updateOrder,
  updateOrderStatus,
  cancelOrder,
  deleteOrder,
} from '../controllers/orderController';
import {
  validateCreateOrder,
  validateUpdateOrder,
  validateUpdateOrderStatus,
  validateOrderId,
  validateOrderPagination,
} from '../middleware/orderValidation';
import { validate } from '../middleware/validation';
import { authenticateToken } from '../middleware/authMiddleware';
import { tenantMiddleware } from '../middleware/tenantMiddleware';
import { requireOwnerOrManager } from '../middleware/rbacMiddleware';

const router = express.Router();

// All routes require authentication and tenant context
router.use(authenticateToken);
router.use(tenantMiddleware);

/**
 * @route   POST /api/orders
 * @desc    Create a new order (deducts stock)
 * @access  Private (all authenticated users)
 */
router.post('/', validateCreateOrder, validate, createOrder);

/**
 * @route   GET /api/orders
 * @desc    Get orders list with pagination
 * @access  Private
 */
router.get('/', validateOrderPagination, validate, getOrders);

/**
 * @route   GET /api/orders/:id
 * @desc    Get single order by ID
 * @access  Private
 */
router.get('/:id', validateOrderId, validate, getOrder);

/**
 * @route   PUT /api/orders/:id
 * @desc    Update order (only Pending status)
 * @access  Private (Owner/Manager)
 */
router.put(
  '/:id',
  requireOwnerOrManager,
  validateOrderId,
  validateUpdateOrder,
  validate,
  updateOrder
);

/**
 * @route   PUT /api/orders/:id/status
 * @desc    Update order status
 * @access  Private (Owner/Manager)
 */
router.put(
  '/:id/status',
  requireOwnerOrManager,
  validateOrderId,
  validateUpdateOrderStatus,
  validate,
  updateOrderStatus
);

/**
 * @route   POST /api/orders/:id/cancel
 * @desc    Cancel order and restore stock
 * @access  Private (Owner/Manager)
 */
router.post(
  '/:id/cancel',
  requireOwnerOrManager,
  validateOrderId,
  validate,
  cancelOrder
);

/**
 * @route   DELETE /api/orders/:id
 * @desc    Delete order (only Cancelled status)
 * @access  Private (Owner/Manager)
 */
router.delete(
  '/:id',
  requireOwnerOrManager,
  validateOrderId,
  validate,
  deleteOrder
);

export default router;
