import api from '@/lib/api';
import type {
  PurchaseOrdersResponse,
  PurchaseOrderResponse,
  CreatePurchaseOrderData,
  UpdatePurchaseOrderData,
  ReceivePOData,
  PurchaseOrderStatus,
} from '@/types/supplier';

export const purchaseOrderService = {
  async getPurchaseOrders(params?: {
    page?: number;
    limit?: number;
    status?: PurchaseOrderStatus;
    supplierId?: string;
  }) {
    const { data } = await api.get<PurchaseOrdersResponse>('/purchase-orders', { params });
    return data.data;
  },

  async getPurchaseOrder(id: string) {
    const { data } = await api.get<PurchaseOrderResponse>(`/purchase-orders/${id}`);
    return data.data.purchaseOrder;
  },

  async createPurchaseOrder(payload: CreatePurchaseOrderData) {
    const { data } = await api.post<PurchaseOrderResponse>('/purchase-orders', payload);
    return data.data.purchaseOrder;
  },

  async updatePurchaseOrder(id: string, payload: UpdatePurchaseOrderData) {
    const { data } = await api.put<PurchaseOrderResponse>(`/purchase-orders/${id}`, payload);
    return data.data.purchaseOrder;
  },

  async updatePOStatus(id: string, status: PurchaseOrderStatus) {
    const { data } = await api.put<PurchaseOrderResponse>(`/purchase-orders/${id}/status`, {
      status,
    });
    return data.data.purchaseOrder;
  },

  async receivePurchaseOrder(id: string, payload: ReceivePOData) {
    const { data } = await api.post<PurchaseOrderResponse>(`/purchase-orders/${id}/receive`, payload);
    return data.data.purchaseOrder;
  },

  async deletePurchaseOrder(id: string) {
    await api.delete(`/purchase-orders/${id}`);
  },
};
