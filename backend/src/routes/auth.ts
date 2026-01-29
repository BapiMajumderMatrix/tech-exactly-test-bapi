import express from 'express';
import {
  register,
  login,
  refreshToken,
  getMe,
} from '../controllers/authController';
import {
  validateRegister,
  validateLogin,
  validateRefreshToken,
  validate,
} from '../middleware/validation';
import { authenticateToken } from '../middleware/authMiddleware';

const router = express.Router();

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user
 * @access  Public (or Private if creating user within tenant)
 */
router.post('/register', validateRegister, validate, register);

/**
 * @route   POST /api/auth/login
 * @desc    Login user
 * @access  Public
 */
router.post('/login', validateLogin, validate, login);

/**
 * @route   POST /api/auth/refresh
 * @desc    Refresh access token
 * @access  Public
 */
router.post('/refresh', validateRefreshToken, validate, refreshToken);

/**
 * @route   GET /api/auth/me
 * @desc    Get current user info
 * @access  Private
 */
router.get('/me', authenticateToken, getMe);

export default router;
