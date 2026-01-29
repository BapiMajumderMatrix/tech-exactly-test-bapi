import api from '@/lib/api';
import type {
  InventoryValueResponse,
  TopSellersResponse,
  StockMovementsResponse,
  DashboardSummaryResponse,
} from '@/types/dashboard';

export const dashboardService = {
  async getInventoryValue() {
    const { data } = await api.get<InventoryValueResponse>('/dashboard/inventory-value');
    return data.data;
  },

  async getTopSellers(params?: { days?: number; limit?: number }) {
    const { data } = await api.get<TopSellersResponse>('/dashboard/top-sellers', { params });
    return data.data;
  },

  async getStockMovements(params?: { days?: number }) {
    const { data } = await api.get<StockMovementsResponse>('/dashboard/stock-movements', { params });
    return data.data;
  },

  async getSummary() {
    const { data } = await api.get<DashboardSummaryResponse>('/dashboard/summary');
    return data.data.summary;
  },
};
