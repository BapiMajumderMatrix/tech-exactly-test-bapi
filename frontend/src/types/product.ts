export type StockMovementType = 'purchase' | 'sale' | 'return' | 'adjustment';

export interface VariantAttributes {
  [key: string]: string;
}

export interface ProductVariant {
  sku: string;
  attributes: VariantAttributes;
  stock: number;
  price: number;
  cost?: number;
}

export interface Product {
  _id: string;
  name: string;
  description?: string;
  category?: string;
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  _id: string;
  productId: string;
  variantSku: string;
  type: StockMovementType;
  quantity: number;
  previousStock: number;
  newStock: number;
  userId?: string;
  reason?: string;
  referenceId?: string;
  referenceType?: 'Order' | 'PurchaseOrder' | 'Adjustment';
  createdAt: string;
}

export interface ProductsResponse {
  success: boolean;
  data: {
    products: Product[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      pages: number;
    };
  };
}

export interface ProductResponse {
  success: boolean;
  data: {
    product: Product;
  };
}

export interface StockMovementsResponse {
  success: boolean;
  data: {
    movements: StockMovement[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      pages: number;
    };
  };
}

export interface CreateProductData {
  name: string;
  description?: string;
  category?: string;
  variants: Array<{
    sku: string;
    attributes: VariantAttributes;
    stock: number;
    price: number;
    cost?: number;
  }>;
}

export interface UpdateProductData {
  name?: string;
  description?: string;
  category?: string;
}

export interface AddVariantData {
  sku: string;
  attributes: VariantAttributes;
  stock: number;
  price: number;
  cost?: number;
}

export interface UpdateVariantData {
  attributes?: VariantAttributes;
  stock?: number;
  price?: number;
  cost?: number;
}

export interface StockMovementData {
  type: StockMovementType;
  quantity: number;
  reason?: string;
}

export interface StockAdjustmentData {
  stock: number;
  reason?: string;
}
