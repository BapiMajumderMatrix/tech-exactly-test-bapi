import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { purchaseOrderService } from '@/services/purchaseOrderService';
import type { PurchaseOrder, PurchaseOrderStatus } from '@/types/supplier';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ErrorMessage } from '@/components/common/ErrorMessage';

function supplierName(po: PurchaseOrder): string {
  const s = po.supplierId;
  return typeof s === 'object' && s?.name ? s.name : '—';
}

export function PurchaseOrdersPage() {
  const [searchParams] = useSearchParams();
  const supplierIdParam = searchParams.get('supplierId') || undefined;

  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<PurchaseOrderStatus | ''>('');

  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === 'Owner' || user?.role === 'Manager';

  useEffect(() => {
    fetchPOs();
  }, [page, statusFilter, supplierIdParam]);

  const fetchPOs = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await purchaseOrderService.getPurchaseOrders({
        page,
        limit: 20,
        status: statusFilter || undefined,
        supplierId: supplierIdParam,
      });
      setOrders(data.purchaseOrders);
      setTotalPages(data.pagination.pages);
      setTotal(data.pagination.total);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load purchase orders');
    } finally {
      setLoading(false);
    }
  };

  if (loading && orders.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50">
        <LoadingSpinner className="py-20" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-sm text-gray-600 hover:text-gray-900">← Dashboard</Link>
            <h1 className="text-lg font-semibold text-gray-900">Purchase Orders</h1>
          </div>
          {canManage && (
            <Link to="/purchase-orders/new" className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">New Purchase Order</Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {error && <ErrorMessage message={error} onRetry={fetchPOs} className="mb-4" />}

        <div className="mb-4 flex gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PurchaseOrderStatus | '')}
            className="rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            <option value="Draft">Draft</option>
            <option value="Sent">Sent</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Received">Received</option>
          </select>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">PO #</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Supplier</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Total</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Created</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {orders.map((po) => (
                <tr key={po._id}>
                  <td className="px-4 py-3">
                    <Link to={`/purchase-orders/${po._id}`} className="font-medium text-indigo-600 hover:text-indigo-900">
                      {po._id.slice(-8)}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-900">{supplierName(po)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                      po.status === 'Received' ? 'bg-green-100 text-green-800' :
                      po.status === 'Confirmed' ? 'bg-blue-100 text-blue-800' :
                      po.status === 'Sent' ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-800'
                    }`}>{po.status}</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-900">${(po.totalAmount || 0).toFixed(2)}</td>
                  <td className="px-4 py-3 text-sm text-gray-500">{po.createdAt ? new Date(po.createdAt).toLocaleDateString() : '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <Link to={`/purchase-orders/${po._id}`} className="text-indigo-600 hover:text-indigo-900 text-sm">View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3">
              <p className="text-sm text-gray-700">Page {page} of {totalPages} ({total} total)</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="rounded border border-gray-300 bg-white px-3 py-1 text-sm disabled:opacity-50">Previous</button>
                <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="rounded border border-gray-300 bg-white px-3 py-1 text-sm disabled:opacity-50">Next</button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
