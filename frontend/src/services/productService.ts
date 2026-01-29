import api from '@/lib/api';
import type {
  ProductsResponse,
  ProductResponse,
  CreateProductData,
  UpdateProductData,
  AddVariantData,
  UpdateVariantData,
  StockMovementData,
  StockAdjustmentData,
  StockMovementsResponse,
} from '@/types/product';

export const productService = {
  async getProducts(params?: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const { data } = await api.get<ProductsResponse>('/products', { params });
    return data.data;
  },

  async getProduct(id: string) {
    const { data } = await api.get<ProductResponse>(`/products/${id}`);
    return data.data.product;
  },

  async createProduct(productData: CreateProductData) {
    const { data } = await api.post<ProductResponse>('/products', productData);
    return data.data.product;
  },

  async updateProduct(id: string, productData: UpdateProductData) {
    const { data } = await api.put<ProductResponse>(`/products/${id}`, productData);
    return data.data.product;
  },

  async deleteProduct(id: string) {
    await api.delete(`/products/${id}`);
  },

  async addVariant(productId: string, variantData: AddVariantData) {
    const { data } = await api.post<ProductResponse>(
      `/products/${productId}/variants`,
      variantData
    );
    return data.data.product;
  },

  async updateVariant(productId: string, sku: string, variantData: UpdateVariantData) {
    const { data } = await api.put<ProductResponse>(
      `/products/${productId}/variants/${sku}`,
      variantData
    );
    return data.data.product;
  },

  async deleteVariant(productId: string, sku: string) {
    const { data } = await api.delete<ProductResponse>(
      `/products/${productId}/variants/${sku}`
    );
    return data.data.product;
  },

  async recordStockMovement(
    productId: string,
    sku: string,
    movementData: StockMovementData
  ) {
    const { data } = await api.post<ProductResponse>(
      `/products/${productId}/variants/${sku}/stock/movements`,
      movementData
    );
    return data.data.product;
  },

  async getStockMovements(
    productId: string,
    sku: string,
    params?: { page?: number; limit?: number }
  ) {
    const { data } = await api.get<StockMovementsResponse>(
      `/products/${productId}/variants/${sku}/stock/movements`,
      { params }
    );
    return data.data;
  },

  async adjustStock(productId: string, sku: string, adjustmentData: StockAdjustmentData) {
    const { data } = await api.post<ProductResponse>(
      `/products/${productId}/variants/${sku}/stock/adjust`,
      adjustmentData
    );
    return data.data.product;
  },
};
