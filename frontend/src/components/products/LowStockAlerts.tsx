import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/lib/api';

interface LowStockItem {
  productId: string;
  productName: string;
  variantSku: string;
  currentStock: number;
  threshold: number;
  incomingStock: number;
  totalAvailable: number;
  isLowStock: boolean;
}

interface LowStockResponse {
  success: boolean;
  data: {
    lowStockItems: LowStockItem[];
    count: number;
  };
}

export function LowStockAlerts() {
  const [items, setItems] = useState<LowStockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchLowStock();
  }, []);

  const fetchLowStock = async () => {
    try {
      setLoading(true);
      setError(null);
      const { data } = await api.get<LowStockResponse>('/dashboard/low-stock?threshold=10');
      if (data.success) {
        setItems(data.data.lowStockItems.filter((item) => item.isLowStock));
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load low stock alerts');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <h3 className="text-sm font-medium text-gray-900">Low Stock Alerts</h3>
        <p className="mt-1 text-sm text-gray-500">Loading...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4">
        <h3 className="text-sm font-medium text-red-900">Low Stock Alerts</h3>
        <p className="mt-1 text-sm text-red-700">{error}</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <h3 className="text-sm font-medium text-gray-900">Low Stock Alerts</h3>
        <p className="mt-1 text-sm text-gray-500">No low stock items</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-yellow-900">
          Low Stock Alerts ({items.length})
        </h3>
        <button
          onClick={fetchLowStock}
          className="text-xs text-yellow-700 hover:text-yellow-900"
        >
          Refresh
        </button>
      </div>
      <ul className="mt-2 space-y-1">
        {items.slice(0, 5).map((item) => (
          <li key={`${item.productId}-${item.variantSku}`}>
            <Link
              to={`/products/${item.productId}`}
              className="block rounded px-2 py-1 text-sm text-yellow-800 hover:bg-yellow-100"
            >
              <span className="font-medium">{item.productName}</span> - {item.variantSku} (
              {item.currentStock} / {item.threshold})
            </Link>
          </li>
        ))}
      </ul>
      {items.length > 5 && (
        <p className="mt-2 text-xs text-yellow-700">
          +{items.length - 5} more items
        </p>
      )}
    </div>
  );
}
