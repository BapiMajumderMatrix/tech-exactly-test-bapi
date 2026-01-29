import { body, param, query, ValidationChain } from 'express-validator';
import { StockMovementType } from '../types';

/**
 * Create product validation rules
 */
export const validateCreateProduct: ValidationChain[] = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Product name is required')
    .isLength({ max: 200 })
    .withMessage('Product name cannot exceed 200 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('category')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Category cannot exceed 100 characters'),
  body('variants')
    .isArray({ min: 1 })
    .withMessage('At least one variant is required'),
  body('variants.*.sku')
    .trim()
    .notEmpty()
    .withMessage('Variant SKU is required'),
  body('variants.*.attributes')
    .notEmpty()
    .withMessage('Variant attributes are required'),
  body('variants.*.stock')
    .isNumeric()
    .withMessage('Stock must be a number')
    .isInt({ min: 0 })
    .withMessage('Stock cannot be negative'),
  body('variants.*.price')
    .isNumeric()
    .withMessage('Price must be a number')
    .isFloat({ min: 0 })
    .withMessage('Price cannot be negative'),
  body('variants.*.cost')
    .optional()
    .isNumeric()
    .withMessage('Cost must be a number')
    .isFloat({ min: 0 })
    .withMessage('Cost cannot be negative'),
];

/**
 * Update product validation rules
 */
export const validateUpdateProduct: ValidationChain[] = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Product name cannot be empty')
    .isLength({ max: 200 })
    .withMessage('Product name cannot exceed 200 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('category')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Category cannot exceed 100 characters'),
];

/**
 * Add variant validation rules
 */
export const validateAddVariant: ValidationChain[] = [
  body('sku')
    .trim()
    .notEmpty()
    .withMessage('Variant SKU is required'),
  body('attributes')
    .notEmpty()
    .withMessage('Variant attributes are required'),
  body('stock')
    .isNumeric()
    .withMessage('Stock must be a number')
    .isInt({ min: 0 })
    .withMessage('Stock cannot be negative'),
  body('price')
    .isNumeric()
    .withMessage('Price must be a number')
    .isFloat({ min: 0 })
    .withMessage('Price cannot be negative'),
  body('cost')
    .optional()
    .isNumeric()
    .withMessage('Cost must be a number')
    .isFloat({ min: 0 })
    .withMessage('Cost cannot be negative'),
];

/**
 * Update variant validation rules
 */
export const validateUpdateVariant: ValidationChain[] = [
  body('price')
    .optional()
    .isNumeric()
    .withMessage('Price must be a number')
    .isFloat({ min: 0 })
    .withMessage('Price cannot be negative'),
  body('cost')
    .optional()
    .isNumeric()
    .withMessage('Cost must be a number')
    .isFloat({ min: 0 })
    .withMessage('Cost cannot be negative'),
  body('attributes')
    .optional()
    .notEmpty()
    .withMessage('Attributes cannot be empty'),
];

/**
 * Stock movement validation rules
 */
export const validateStockMovement: ValidationChain[] = [
  body('type')
    .isIn(Object.values(StockMovementType))
    .withMessage(`Type must be one of: ${Object.values(StockMovementType).join(', ')}`),
  body('quantity')
    .isNumeric()
    .withMessage('Quantity must be a number')
    .custom((value) => {
      if (value === 0) {
        throw new Error('Quantity cannot be zero');
      }
      return true;
    }),
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Reason cannot exceed 500 characters'),
  body('referenceId')
    .optional()
    .isMongoId()
    .withMessage('Invalid reference ID format'),
  body('referenceType')
    .optional()
    .isIn(['Order', 'PurchaseOrder', 'Adjustment'])
    .withMessage('Invalid reference type'),
];

/**
 * Stock adjustment validation rules
 */
export const validateStockAdjustment: ValidationChain[] = [
  body('newStock')
    .isNumeric()
    .withMessage('New stock must be a number')
    .isInt({ min: 0 })
    .withMessage('Stock cannot be negative'),
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Reason cannot exceed 500 characters'),
];

/**
 * Pagination validation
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
  query('category')
    .optional()
    .trim(),
  query('search')
    .optional()
    .trim(),
  query('sortBy')
    .optional()
    .isIn(['name', 'createdAt', 'category'])
    .withMessage('Invalid sort field'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc'),
];

/**
 * Product ID validation
 */
export const validateProductId: ValidationChain[] = [
  param('id')
    .isMongoId()
    .withMessage('Invalid product ID format'),
];

/**
 * Variant SKU validation
 */
export const validateVariantSku: ValidationChain[] = [
  param('sku')
    .trim()
    .notEmpty()
    .withMessage('Variant SKU is required'),
];
