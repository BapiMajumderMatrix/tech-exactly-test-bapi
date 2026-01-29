export type OrderStatus = 'Pending' | 'Processing' | 'Completed' | 'Cancelled';

export interface OrderItem {
  productId: string | { _id: string; name?: string; variants?: unknown[] };
  variantSku: string;
  quantity: number;
  price: number;
}

export interface Order {
  _id: string;
  tenantId: string;
  userId: string | { _id: string; firstName?: string; lastName?: string; email?: string };
  status: OrderStatus;
  items: OrderItem[];
  totalAmount: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrdersResponse {
  success: boolean;
  data: {
    orders: Order[];
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

export interface OrderResponse {
  success: boolean;
  data: { order: Order };
}

export interface CreateOrderData {
  items: Array<{ productId: string; variantSku: string; quantity: number; price: number }>;
  notes?: string;
}

export interface UpdateOrderData {
  items?: Array<{ productId: string; variantSku: string; quantity: number; price: number }>;
  notes?: string;
}
