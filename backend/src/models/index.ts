// Export all models from a single file for easier imports
export { default as Tenant } from './Tenant';
export { default as User } from './User';
export { default as Product } from './Product';
export { default as StockMovement } from './StockMovement';
export { default as Supplier } from './Supplier';
export { default as PurchaseOrder } from './PurchaseOrder';
export { default as Order } from './Order';

// Export interfaces/types
export type { ITenant } from './Tenant';
export type { IUser } from './User';
export type { IProduct } from './Product';
export type { IStockMovement } from './StockMovement';
export type { ISupplier } from './Supplier';
export type { IPurchaseOrder } from './PurchaseOrder';
export type { IOrder } from './Order';
