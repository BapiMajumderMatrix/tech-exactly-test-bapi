import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { orderService } from '@/services/orderService';
import type { Order, OrderItem, OrderStatus } from '@/types/order';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ErrorMessage } from '@/components/common/ErrorMessage';

function productName(item: OrderItem): string {
  const p = item.productId;
  if (typeof p === 'object' && p != null && 'name' in p) return (p as { name?: string }).name ?? '—';
  return '—';
}

function createdBy(order: Order): string {
  const u = order.userId;
  if (typeof u === 'object' && u != null && 'firstName' in u && 'lastName' in u) {
    return [u.firstName, u.lastName].filter(Boolean).join(' ') || '—';
  }
  return '—';
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === 'Owner' || user?.role === 'Manager';

  useEffect(() => {
    if (id) fetchOrder();
  }, [id]);

  const fetchOrder = async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const o = await orderService.getOrder(id);
      setOrder(o);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { error?: { message?: string } } } };
      setError(ax.response?.data?.error?.message || 'Failed to load order');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (status: OrderStatus) => {
    if (!id || !canManage) return;
    try {
      setUpdating(true);
      const updated = await orderService.updateOrderStatus(id, status);
      setOrder(updated);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { error?: { message?: string } } } };
      setError(ax.response?.data?.error?.message || 'Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  const handleCancel = async () => {
    if (!id || !canManage) return;
    if (!window.confirm('Cancel this order and restore stock?')) return;
    try {
      setUpdating(true);
      const updated = await orderService.cancelOrder(id);
      setOrder(updated);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { error?: { message?: string } } } };
      setError(ax.response?.data?.error?.message || 'Failed to cancel order');
    } finally {
      setUpdating(false);
    }
  };

  if (loading && !order) {
    return (
      <div className="min-h-screen bg-gray-50">
        <LoadingSpinner className="py-20" />
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <ErrorMessage message={error} onRetry={fetchOrder} />
        <Link to="/orders" className="mt-4 inline-block text-sm text-indigo-600 hover:text-indigo-900">
          ← Back to Orders
        </Link>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <p className="text-gray-600">Order not found.</p>
        <Link to="/orders" className="mt-4 inline-block text-sm text-indigo-600 hover:text-indigo-900">
          ← Back to Orders
        </Link>
      </div>
    );
  }

  const canCancel = canManage && order.status !== 'Completed' && order.status !== 'Cancelled';

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link to="/orders" className="text-sm text-gray-600 hover:text-gray-900">
              ← Orders
            </Link>
            <h1 className="text-lg font-semibold text-gray-900">Order {order._id.slice(-8)}</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {error && <ErrorMessage message={error} onRetry={fetchOrder} className="mb-4" />}

        <div className="space-y-6">
          <div className="rounded-lg border border-gray-200 bg-white p-6">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm font-medium text-gray-500">Status</dt>
                <dd>
                  <span
                    className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                      order.status === 'Completed'
                        ? 'bg-green-100 text-green-800'
                        : order.status === 'Processing'
                          ? 'bg-blue-100 text-blue-800'
                          : order.status === 'Cancelled'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {order.status}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Total</dt>
                <dd className="text-lg font-semibold text-gray-900">
                  ${(order.totalAmount ?? 0).toFixed(2)}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Created by</dt>
                <dd className="text-gray-900">{createdBy(order)}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Created</dt>
                <dd className="text-gray-900">
                  {order.createdAt ? new Date(order.createdAt).toLocaleString() : '—'}
                </dd>
              </div>
            </dl>

            {canManage && order.status !== 'Cancelled' && order.status !== 'Completed' && (
              <div className="mt-6 flex flex-wrap gap-2 border-t border-gray-100 pt-4">
                {order.status === 'Pending' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange('Processing')}
                    disabled={updating}
                    className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    Mark Processing
                  </button>
                )}
                {order.status === 'Processing' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange('Completed')}
                    disabled={updating}
                    className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    Mark Completed
                  </button>
                )}
                {canCancel && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={updating}
                    className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    Cancel order
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-gray-200 bg-white p-6">
            <h2 className="mb-4 text-base font-semibold text-gray-900">Items</h2>
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium uppercase text-gray-500">
                    Product
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium uppercase text-gray-500">
                    Variant (SKU)
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-medium uppercase text-gray-500">
                    Qty
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-medium uppercase text-gray-500">
                    Price
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-medium uppercase text-gray-500">
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {order.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3 text-sm text-gray-900">{productName(item)}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{item.variantSku}</td>
                    <td className="px-4 py-3 text-right text-sm text-gray-900">{item.quantity}</td>
                    <td className="px-4 py-3 text-right text-sm text-gray-900">
                      ${(item.price ?? 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-medium text-gray-900">
                      ${((item.quantity ?? 0) * (item.price ?? 0)).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {order.notes && (
            <div className="rounded-lg border border-gray-200 bg-white p-6">
              <h2 className="mb-2 text-base font-semibold text-gray-900">Notes</h2>
              <p className="text-sm text-gray-600 whitespace-pre-wrap">{order.notes}</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
