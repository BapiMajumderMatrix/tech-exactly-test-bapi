import api from '@/lib/api';
import type {
  Order,
  OrderStatus,
  OrdersResponse,
  OrderResponse,
  CreateOrderData,
  UpdateOrderData,
} from '@/types/order';

export const orderService = {
  async getOrders(params?: {
    page?: number;
    limit?: number;
    status?: OrderStatus;
    userId?: string;
  }) {
    const { data } = await api.get<OrdersResponse>('/orders', { params });
    return data.data;
  },

  async getOrder(id: string) {
    const { data } = await api.get<OrderResponse>(`/orders/${id}`);
    return data.data.order;
  },

  async createOrder(payload: CreateOrderData) {
    const { data } = await api.post<OrderResponse>('/orders', payload);
    return data.data.order;
  },

  async updateOrder(id: string, payload: UpdateOrderData) {
    const { data } = await api.put<OrderResponse>(`/orders/${id}`, payload);
    return data.data.order;
  },

  async updateOrderStatus(id: string, status: OrderStatus) {
    const { data } = await api.put<OrderResponse>(`/orders/${id}/status`, { status });
    return data.data.order;
  },

  async cancelOrder(id: string) {
    const { data } = await api.post<OrderResponse>(`/orders/${id}/cancel`);
    return data.data.order;
  },

  async deleteOrder(id: string) {
    await api.delete(`/orders/${id}`);
  },
};
