export interface InventoryValueResponse {
  success: boolean;
  data: {
    totalValue: number;
    totalItems: number;
    items: Array<{
      productName: string;
      variantSku: string;
      stock: number;
      cost: number;
      value: number;
    }>;
  };
}

export interface TopSellerItem {
  productId: string;
  productName: string;
  variantSku: string;
  totalQuantity: number;
  totalRevenue: number;
  orderCount: number;
}

export interface TopSellersResponse {
  success: boolean;
  data: {
    topSellers: TopSellerItem[];
    period: string;
  };
}

export interface StockMovementsResponse {
  success: boolean;
  data: {
    movements: {
      labels: string[];
      datasets: {
        purchase: number[];
        sale: number[];
        return: number[];
        adjustment: number[];
      };
    };
    period: string;
  };
}

export interface DashboardSummaryResponse {
  success: boolean;
  data: {
    summary: {
      inventoryValue: number;
      lowStockCount: number;
      totalRevenue: number;
      totalOrders: number;
      recentMovements: number;
    };
  };
}
