import { body, param, query, ValidationChain } from 'express-validator';

/**
 * Create order validation rules
 */
export const validateCreateOrder: ValidationChain[] = [
  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one item is required'),
  body('items.*.productId')
    .isMongoId()
    .withMessage('Invalid product ID format'),
  body('items.*.variantSku')
    .trim()
    .notEmpty()
    .withMessage('Variant SKU is required'),
  body('items.*.quantity')
    .isNumeric()
    .withMessage('Quantity must be a number')
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1'),
  body('items.*.price')
    .isNumeric()
    .withMessage('Price must be a number')
    .isFloat({ min: 0 })
    .withMessage('Price cannot be negative'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes cannot exceed 1000 characters'),
];

/**
 * Update order validation rules
 */
export const validateUpdateOrder: ValidationChain[] = [
  body('items')
    .optional()
    .isArray({ min: 1 })
    .withMessage('At least one item is required'),
  body('items.*.productId')
    .optional()
    .isMongoId()
    .withMessage('Invalid product ID format'),
  body('items.*.variantSku')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Variant SKU is required'),
  body('items.*.quantity')
    .optional()
    .isNumeric()
    .withMessage('Quantity must be a number')
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1'),
  body('items.*.price')
    .optional()
    .isNumeric()
    .withMessage('Price must be a number')
    .isFloat({ min: 0 })
    .withMessage('Price cannot be negative'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes cannot exceed 1000 characters'),
];

/**
 * Update order status validation rules
 */
export const validateUpdateOrderStatus: ValidationChain[] = [
  body('status')
    .isIn(['Pending', 'Processing', 'Completed', 'Cancelled'])
    .withMessage('Invalid status. Must be one of: Pending, Processing, Completed, Cancelled'),
];

/**
 * Order ID validation
 */
export const validateOrderId: ValidationChain[] = [
  param('id')
    .isMongoId()
    .withMessage('Invalid order ID format'),
];

/**
 * Pagination and filtering validation
 */
export const validateOrderPagination: ValidationChain[] = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('Limit must be between 1 and 1000'),
  query('status')
    .optional()
    .isIn(['Pending', 'Processing', 'Completed', 'Cancelled'])
    .withMessage('Invalid status filter'),
  query('userId')
    .optional()
    .isMongoId()
    .withMessage('Invalid user ID format'),
];
