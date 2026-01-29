import { body, param, query, ValidationChain } from 'express-validator';

/**
 * Create supplier validation rules
 */
export const validateCreateSupplier: ValidationChain[] = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Supplier name is required')
    .isLength({ max: 200 })
    .withMessage('Supplier name cannot exceed 200 characters'),
  body('contactInfo.email')
    .optional()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('contactInfo.phone')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Phone number cannot exceed 20 characters'),
  body('contactInfo.address')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Address cannot exceed 500 characters'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes cannot exceed 1000 characters'),
];

/**
 * Update supplier validation rules
 */
export const validateUpdateSupplier: ValidationChain[] = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Supplier name cannot be empty')
    .isLength({ max: 200 })
    .withMessage('Supplier name cannot exceed 200 characters'),
  body('contactInfo.email')
    .optional()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('contactInfo.phone')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Phone number cannot exceed 20 characters'),
  body('contactInfo.address')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Address cannot exceed 500 characters'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes cannot exceed 1000 characters'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),
];

/**
 * Add pricing validation rules
 */
export const validateAddPricing: ValidationChain[] = [
  body('productId')
    .isMongoId()
    .withMessage('Invalid product ID format'),
  body('variantSku')
    .optional()
    .trim(),
  body('price')
    .isNumeric()
    .withMessage('Price must be a number')
    .isFloat({ min: 0 })
    .withMessage('Price cannot be negative'),
];

/**
 * Purchase Order validation rules
 */
export const validateCreatePurchaseOrder: ValidationChain[] = [
  body('supplierId')
    .isMongoId()
    .withMessage('Invalid supplier ID format'),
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
  body('items.*.expectedPrice')
    .isNumeric()
    .withMessage('Expected price must be a number')
    .isFloat({ min: 0 })
    .withMessage('Expected price cannot be negative'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes cannot exceed 1000 characters'),
];

/**
 * Update Purchase Order validation rules (items optional)
 */
export const validateUpdatePurchaseOrder: ValidationChain[] = [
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
  body('items.*.expectedPrice')
    .optional()
    .isNumeric()
    .withMessage('Expected price must be a number')
    .isFloat({ min: 0 })
    .withMessage('Expected price cannot be negative'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes cannot exceed 1000 characters'),
];

/**
 * Update PO status validation rules
 */
export const validateUpdatePOStatus: ValidationChain[] = [
  body('status')
    .isIn(['Draft', 'Sent', 'Confirmed', 'Received'])
    .withMessage('Invalid status. Must be one of: Draft, Sent, Confirmed, Received'),
];

/**
 * Receive PO validation rules
 */
export const validateReceivePO: ValidationChain[] = [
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
  body('items.*.receivedQuantity')
    .isNumeric()
    .withMessage('Received quantity must be a number')
    .isInt({ min: 0 })
    .withMessage('Received quantity cannot be negative'),
  body('items.*.actualPrice')
    .optional()
    .isNumeric()
    .withMessage('Actual price must be a number')
    .isFloat({ min: 0 })
    .withMessage('Actual price cannot be negative'),
];

/**
 * Supplier ID validation
 */
export const validateSupplierId: ValidationChain[] = [
  param('id')
    .isMongoId()
    .withMessage('Invalid supplier ID format'),
];

/**
 * Purchase Order ID validation
 */
export const validatePOId: ValidationChain[] = [
  param('id')
    .isMongoId()
    .withMessage('Invalid purchase order ID format'),
];

/**
 * Pagination validation (reuse from productValidation)
 */
export const validatePagination: ValidationChain[] = [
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
    .isIn(['Draft', 'Sent', 'Confirmed', 'Received'])
    .withMessage('Invalid status filter'),
  query('supplierId')
    .optional()
    .isMongoId()
    .withMessage('Invalid supplier ID format'),
];
