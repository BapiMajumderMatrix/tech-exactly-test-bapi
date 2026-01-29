import express from 'express';
import {
  getInventoryValue,
  getLowStockAlerts,
  getTopSellers,
  getStockMovements,
  getDashboardSummary,
} from '../controllers/dashboardController';
import { authenticateToken } from '../middleware/authMiddleware';
import { tenantMiddleware } from '../middleware/tenantMiddleware';

const router = express.Router();

// All routes require authentication and tenant context
router.use(authenticateToken);
router.use(tenantMiddleware);

/**
 * @route   GET /api/dashboard/inventory-value
 * @desc    Get total inventory value
 * @access  Private
 */
router.get('/inventory-value', getInventoryValue);

/**
 * @route   GET /api/dashboard/low-stock
 * @desc    Get low-stock alerts (considering pending POs)
 * @access  Private
 * @query   threshold (optional, default: 10)
 */
router.get('/low-stock', getLowStockAlerts);

/**
 * @route   GET /api/dashboard/top-sellers
 * @desc    Get top sellers (last 30 days)
 * @access  Private
 * @query   days (optional, default: 30), limit (optional, default: 5)
 */
router.get('/top-sellers', getTopSellers);

/**
 * @route   GET /api/dashboard/stock-movements
 * @desc    Get stock movement graph data (last 7 days)
 * @access  Private
 * @query   days (optional, default: 7)
 */
router.get('/stock-movements', getStockMovements);

/**
 * @route   GET /api/dashboard/summary
 * @desc    Get dashboard summary (all metrics)
 * @access  Private
 */
router.get('/summary', getDashboardSummary);

export default router;
