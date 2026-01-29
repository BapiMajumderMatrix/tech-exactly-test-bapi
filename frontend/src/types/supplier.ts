export interface SupplierContactInfo {
  email?: string;
  phone?: string;
  address?: string;
}

export interface Supplier {
  _id: string;
  name: string;
  contactInfo?: SupplierContactInfo;
  notes?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupplierData {
  name: string;
  contactInfo?: SupplierContactInfo;
  notes?: string;
  isActive?: boolean;
}

export interface UpdateSupplierData {
  name?: string;
  contactInfo?: SupplierContactInfo;
  notes?: string;
  isActive?: boolean;
}

export interface SuppliersResponse {
  success: boolean;
  data: {
    suppliers: Supplier[];
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

export interface SupplierResponse {
  success: boolean;
  data: { supplier: Supplier };
}

export type PurchaseOrderStatus = 'Draft' | 'Sent' | 'Confirmed' | 'Received';

export interface PurchaseOrderItem {
  productId: string;
  variantSku: string;
  quantity: number;
  expectedPrice: number;
  receivedQuantity?: number;
  actualPrice?: number;
}

export interface PurchaseOrder {
  _id: string;
  supplierId: string | { _id: string; name: string };
  status: PurchaseOrderStatus;
  items: PurchaseOrderItem[];
  totalAmount: number;
  notes?: string;
  createdBy?: string | { firstName?: string; lastName?: string; email?: string };
  receivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePurchaseOrderData {
  supplierId: string;
  items: Array<{
    productId: string;
    variantSku: string;
    quantity: number;
    expectedPrice: number;
  }>;
  notes?: string;
}

export interface UpdatePurchaseOrderData {
  items?: PurchaseOrderItem[];
  notes?: string;
}

export interface ReceivePOData {
  items: Array<{
    productId: string;
    variantSku: string;
    receivedQuantity: number;
    actualPrice?: number;
  }>;
}

export interface PurchaseOrdersResponse {
  success: boolean;
  data: {
    purchaseOrders: PurchaseOrder[];
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

export interface PurchaseOrderResponse {
  success: boolean;
  data: { purchaseOrder: PurchaseOrder };
}
