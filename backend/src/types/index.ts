// User Roles
export enum UserRole {
  OWNER = 'Owner',
  MANAGER = 'Manager',
  STAFF = 'Staff',
}

// Purchase Order Status
export enum PurchaseOrderStatus {
  DRAFT = 'Draft',
  SENT = 'Sent',
  CONFIRMED = 'Confirmed',
  RECEIVED = 'Received',
}

// Sales Order Status
export enum OrderStatus {
  PENDING = 'Pending',
  PROCESSING = 'Processing',
  COMPLETED = 'Completed',
  CANCELLED = 'Cancelled',
}

// Stock Movement Types
export enum StockMovementType {
  PURCHASE = 'purchase',
  SALE = 'sale',
  RETURN = 'return',
  ADJUSTMENT = 'adjustment',
}

// Product Variant Attributes
export interface VariantAttributes {
  [key: string]: string; // e.g., { size: 'M', color: 'Red' }
}

// Product Variant
export interface ProductVariant {
  sku: string;
  attributes: VariantAttributes;
  stock: number;
  price: number;
  cost?: number; // Optional cost for profit calculations
}

// JWT Payload
export interface JWTPayload {
  userId: string;
  tenantId: string;
  email: string;
  role: UserRole;
}

import { Request } from 'express';

// Express Request with User
export interface AuthenticatedRequest extends Request {
  user?: JWTPayload;
  tenantId?: string;
}
