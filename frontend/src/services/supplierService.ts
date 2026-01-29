import api from '@/lib/api';
import type {
  SuppliersResponse,
  SupplierResponse,
  CreateSupplierData,
  UpdateSupplierData,
} from '@/types/supplier';

export const supplierService = {
  async getSuppliers(params?: { page?: number; limit?: number; isActive?: boolean }) {
    const { data } = await api.get<SuppliersResponse>('/suppliers', { params });
    return data.data;
  },

  async getSupplier(id: string) {
    const { data } = await api.get<SupplierResponse>(`/suppliers/${id}`);
    return data.data.supplier;
  },

  async createSupplier(payload: CreateSupplierData) {
    const { data } = await api.post<SupplierResponse>('/suppliers', payload);
    return data.data.supplier;
  },

  async updateSupplier(id: string, payload: UpdateSupplierData) {
    const { data } = await api.put<SupplierResponse>(`/suppliers/${id}`, payload);
    return data.data.supplier;
  },

  async deleteSupplier(id: string) {
    await api.delete(`/suppliers/${id}`);
  },
};
