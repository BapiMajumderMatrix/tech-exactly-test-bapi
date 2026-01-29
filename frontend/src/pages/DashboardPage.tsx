import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { dashboardService } from '@/services/dashboardService';
import { useSocket } from '@/hooks/useSocket';
import { LowStockAlerts } from '@/components/products/LowStockAlerts';
import { StockMovementChart } from '@/components/dashboard/StockMovementChart';
import type { TopSellerItem, StockMovementsResponse } from '@/types/dashboard';

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const socket = useSocket();

  const [inventoryValue, setInventoryValue] = useState<number | null>(null);
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const [inventoryLoading, setInventoryLoading] = useState(true);

  const [topSellers, setTopSellers] = useState<TopSellerItem[]>([]);
  const [topSellersError, setTopSellersError] = useState<string | null>(null);
  const [topSellersLoading, setTopSellersLoading] = useState(true);

  const [stockMovements, setStockMovements] = useState<StockMovementsResponse['data'] | null>(null);
  const [stockMovementsError, setStockMovementsError] = useState<string | null>(null);
  const [stockMovementsLoading, setStockMovementsLoading] = useState(true);

  const [summary, setSummary] = useState<{
    inventoryValue: number;
    lowStockCount: number;
    totalRevenue: number;
    totalOrders: number;
    recentMovements: number;
  } | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  const fetchInventoryValue = async () => {
    setInventoryLoading(true);
    setInventoryError(null);
    try {
      const data = await dashboardService.getInventoryValue();
      setInventoryValue(data.totalValue);
    } catch (err: any) {
      setInventoryError(err.response?.data?.error?.message || 'Failed to load inventory value');
    } finally {
      setInventoryLoading(false);
    }
  };

  const fetchTopSellers = async () => {
    setTopSellersLoading(true);
    setTopSellersError(null);
    try {
      const data = await dashboardService.getTopSellers({ days: 30, limit: 5 });
      setTopSellers(data.topSellers);
    } catch (err: any) {
      setTopSellersError(err.response?.data?.error?.message || 'Failed to load top sellers');
    } finally {
      setTopSellersLoading(false);
    }
  };

  const fetchStockMovements = async () => {
    setStockMovementsLoading(true);
    setStockMovementsError(null);
    try {
      const data = await dashboardService.getStockMovements({ days: 7 });
      setStockMovements(data);
    } catch (err: any) {
      setStockMovementsError(err.response?.data?.error?.message || 'Failed to load stock movements');
    } finally {
      setStockMovementsLoading(false);
    }
  };

  const fetchSummary = async () => {
    setSummaryLoading(true);
    try {
      const s = await dashboardService.getSummary();
      setSummary(s);
    } catch {
      setSummary(null);
    } finally {
      setSummaryLoading(false);
    }
  };

  const refetchAll = () => {
    fetchInventoryValue();
    fetchTopSellers();
    fetchStockMovements();
    fetchSummary();
  };

  useEffect(() => {
    refetchAll();
  }, []);

  // Real-time: refetch dashboard when stock or orders change
  useEffect(() => {
    if (!socket) return;
    const onUpdate = () => refetchAll();
    socket.on('stock-updated', onUpdate);
    socket.on('order-created', onUpdate);
    socket.on('order-status-updated', onUpdate);
    socket.on('po-status-updated', onUpdate);
    socket.on('po-received', onUpdate);
    return () => {
      socket.off('stock-updated', onUpdate);
      socket.off('order-created', onUpdate);
      socket.off('order-status-updated', onUpdate);
      socket.off('po-status-updated', onUpdate);
      socket.off('po-received', onUpdate);
    };
  }, [socket]);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <h1 className="text-lg font-semibold text-gray-900">Inventory Management</h1>
          <div className="flex items-center gap-4">
            {user?.tenantName && (
              <span className="text-sm font-medium text-gray-700">{user.tenantName}</span>
            )}
            <span className="text-sm text-gray-600">
              {user?.firstName} {user?.lastName} ({user?.role})
            </span>
            <button
              type="button"
              onClick={() => logout()}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <h2 className="text-xl font-medium text-gray-900">Dashboard</h2>
        <p className="mt-1 text-sm text-gray-500">
          Welcome back. Overview of your inventory and sales.
        </p>

        {/* Summary cards */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">Inventory value</h3>
            {inventoryLoading ? (
              <div className="mt-2 h-8 w-24 animate-pulse rounded bg-gray-200" />
            ) : inventoryError ? (
              <p className="mt-2 text-sm text-red-600">{inventoryError}</p>
            ) : (
              <p className="mt-2 text-2xl font-semibold text-gray-900">
                ${(inventoryValue ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            )}
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">Revenue (30 days)</h3>
            {summaryLoading ? (
              <div className="mt-2 h-8 w-24 animate-pulse rounded bg-gray-200" />
            ) : (
              <p className="mt-2 text-2xl font-semibold text-gray-900">
                ${(summary?.totalRevenue ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            )}
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">Orders (30 days)</h3>
            {summaryLoading ? (
              <div className="mt-2 h-8 w-24 animate-pulse rounded bg-gray-200" />
            ) : (
              <p className="mt-2 text-2xl font-semibold text-gray-900">{summary?.totalOrders ?? 0}</p>
            )}
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">Movements (7 days)</h3>
            {summaryLoading ? (
              <div className="mt-2 h-8 w-24 animate-pulse rounded bg-gray-200" />
            ) : (
              <p className="mt-2 text-2xl font-semibold text-gray-900">{summary?.recentMovements ?? 0}</p>
            )}
          </div>
        </div>

        {/* Low stock alerts */}
        <div className="mt-8">
          <LowStockAlerts />
        </div>

        {/* Top 5 sellers + Stock movement chart */}
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-lg border border-gray-200 bg-white p-6">
            <h3 className="text-sm font-medium text-gray-900">Top 5 sellers (30 days)</h3>
            {topSellersLoading ? (
              <div className="mt-4 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-10 animate-pulse rounded bg-gray-100" />
                ))}
              </div>
            ) : topSellersError ? (
              <div className="mt-4">
                <p className="text-sm text-red-600">{topSellersError}</p>
                <button
                  type="button"
                  onClick={fetchTopSellers}
                  className="mt-2 text-sm font-medium text-indigo-600 hover:text-indigo-800"
                >
                  Retry
                </button>
              </div>
            ) : topSellers.length === 0 ? (
              <p className="mt-4 text-sm text-gray-500">No sales in the last 30 days.</p>
            ) : (
              <div className="mt-4 overflow-hidden rounded border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Product / Variant</th>
                      <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">Qty</th>
                      <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {topSellers.map((row) => (
                      <tr key={`${row.productId}-${row.variantSku}`}>
                        <td className="px-3 py-2 text-sm text-gray-900">
                          {row.productName} — {row.variantSku}
                        </td>
                        <td className="px-3 py-2 text-right text-sm text-gray-900">{row.totalQuantity}</td>
                        <td className="px-3 py-2 text-right text-sm text-gray-900">
                          ${row.totalRevenue.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <StockMovementChart
            data={stockMovements}
            loading={stockMovementsLoading}
            error={stockMovementsError}
            onRetry={fetchStockMovements}
          />
        </div>

        {/* Quick links */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            to="/products"
            className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm hover:border-indigo-300 hover:shadow"
          >
            <h3 className="font-medium text-gray-900">Products</h3>
            <p className="mt-1 text-sm text-gray-500">Manage products and variants</p>
          </Link>
          <Link
            to="/suppliers"
            className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm hover:border-indigo-300 hover:shadow"
          >
            <h3 className="font-medium text-gray-900">Suppliers</h3>
            <p className="mt-1 text-sm text-gray-500">Suppliers and contacts</p>
          </Link>
          <Link
            to="/purchase-orders"
            className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm hover:border-indigo-300 hover:shadow"
          >
            <h3 className="font-medium text-gray-900">Purchase Orders</h3>
            <p className="mt-1 text-sm text-gray-500">Create and receive POs</p>
          </Link>
          <Link
            to="/orders"
            className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm hover:border-indigo-300 hover:shadow"
          >
            <h3 className="font-medium text-gray-900">Orders</h3>
            <p className="mt-1 text-sm text-gray-500">Sales orders</p>
          </Link>
        </div>
      </main>
    </div>
  );
}
