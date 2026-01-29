import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { purchaseOrderService } from '@/services/purchaseOrderService';
import type { PurchaseOrder, PurchaseOrderStatus } from '@/types/supplier';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ErrorMessage } from '@/components/common/ErrorMessage';

function supplierName(po: PurchaseOrder): string {
  const s = po.supplierId;
  return typeof s === 'object' && s?.name ? s.name : '—';
}

const NEXT_STATUS: Record<PurchaseOrderStatus, PurchaseOrderStatus | null> = {
  Draft: 'Sent',
  Sent: 'Confirmed',
  Confirmed: 'Received',
  Received: null,
};

export function PurchaseOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [po, setPo] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [showReceiveForm, setShowReceiveForm] = useState(false);
  const [receiveQuantities, setReceiveQuantities] = useState<Record<string, number>>({});
  const [submittingReceive, setSubmittingReceive] = useState(false);

  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === 'Owner' || user?.role === 'Manager';

  const fetchPO = () => {
    if (!id) return;
    purchaseOrderService
      .getPurchaseOrder(id)
      .then(setPo)
      .catch((err: any) => setError(err.response?.data?.error?.message || 'Failed to load purchase order'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (id) fetchPO();
  }, [id]);

  const handleStatusUpdate = async (newStatus: PurchaseOrderStatus) => {
    if (!id) return;
    try {
      setUpdating(true);
      const updated = await purchaseOrderService.updatePOStatus(id, newStatus);
      setPo(updated);
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  const handleReceive = async () => {
    if (!id || !po) return;
    const items = po.items
      .map((item) => {
        const key = `${item.productId}:${item.variantSku}`;
        const qty = receiveQuantities[key];
        if (!qty || qty <= 0) return null;
        return {
          productId: typeof item.productId === 'object' ? (item.productId as any)._id : item.productId,
          variantSku: item.variantSku,
          receivedQuantity: qty,
        };
      })
      .filter(Boolean) as { productId: string; variantSku: string; receivedQuantity: number }[];
    if (items.length === 0) {
      alert('Enter at least one quantity to receive');
      return;
    }
    try {
      setSubmittingReceive(true);
      const updated = await purchaseOrderService.receivePurchaseOrder(id, { items });
      setPo(updated);
      setShowReceiveForm(false);
      setReceiveQuantities({});
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to receive');
    } finally {
      setSubmittingReceive(false);
    }
  };

  if (loading && !po) return <div className="min-h-screen bg-gray-50"><LoadingSpinner className="py-20" /></div>;
  if (error || !po) return <div className="min-h-screen bg-gray-50 p-8"><ErrorMessage message={error || 'Purchase order not found'} onRetry={fetchPO} /></div>;

  const nextStatus = NEXT_STATUS[po.status];
  const canReceive = po.status === 'Confirmed' && canManage;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link to="/purchase-orders" className="text-sm text-gray-600 hover:text-gray-900">← Purchase Orders</Link>
            <h1 className="text-lg font-semibold text-gray-900">PO {po._id.slice(-8)}</h1>
            <span className={`rounded-full px-2 py-1 text-xs font-medium ${
              po.status === 'Received' ? 'bg-green-100 text-green-800' :
              po.status === 'Confirmed' ? 'bg-blue-100 text-blue-800' :
              po.status === 'Sent' ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-800'
            }`}>{po.status}</span>
          </div>
          {canManage && nextStatus && (
            <button
              type="button"
              disabled={updating}
              onClick={() => handleStatusUpdate(nextStatus)}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {updating ? 'Updating...' : `Mark as ${nextStatus}`}
            </button>
          )}
          {canReceive && (
            <button
              type="button"
              onClick={() => setShowReceiveForm(true)}
              className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
            >
              Receive
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-lg border border-gray-200 bg-white p-6 mb-6">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div><dt className="text-sm text-gray-500">Supplier</dt><dd className="text-sm font-medium text-gray-900">{supplierName(po)}</dd></div>
            <div><dt className="text-sm text-gray-500">Total</dt><dd className="text-sm font-medium text-gray-900">${(po.totalAmount || 0).toFixed(2)}</dd></div>
            {po.notes && <div className="sm:col-span-2"><dt className="text-sm text-gray-500">Notes</dt><dd className="text-sm text-gray-900">{po.notes}</dd></div>}
          </dl>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
          <h2 className="px-4 py-3 text-sm font-medium text-gray-900 border-b border-gray-200">Line items</h2>
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Product / Variant</th>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Qty</th>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Expected price</th>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {po.items?.map((item, idx) => {
                const productId = typeof item.productId === 'object' ? (item.productId as any)?._id : item.productId;
                const key = `${productId}:${item.variantSku}`;
                const received = item.receivedQuantity ?? 0;
                const pending = item.quantity - received;
                return (
                  <tr key={idx}>
                    <td className="px-4 py-2 text-sm text-gray-900">{item.variantSku}</td>
                    <td className="px-4 py-2 text-sm text-gray-900">{item.quantity}</td>
                    <td className="px-4 py-2 text-sm text-gray-900">${(item.expectedPrice || 0).toFixed(2)}</td>
                    <td className="px-4 py-2 text-sm text-gray-900">{received} / {item.quantity}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {showReceiveForm && canReceive && (
          <div className="mt-6 rounded-lg border border-gray-200 bg-white p-6">
            <h2 className="text-sm font-medium text-gray-900 mb-4">Receive goods</h2>
            <div className="space-y-3">
              {po.items?.map((item, idx) => {
                const productId = typeof item.productId === 'object' ? (item.productId as any)?._id : item.productId;
                const key = `${productId}:${item.variantSku}`;
                const pending = item.quantity - (item.receivedQuantity ?? 0);
                if (pending <= 0) return null;
                return (
                  <div key={idx} className="flex items-center gap-2">
                    <label className="w-24 text-sm text-gray-700">{item.variantSku}</label>
                    <input
                      type="number"
                      min={0}
                      max={pending}
                      value={receiveQuantities[key] ?? ''}
                      onChange={(e) => setReceiveQuantities((q) => ({ ...q, [key]: parseInt(e.target.value, 10) || 0 }))}
                      className="w-20 rounded border border-gray-300 px-2 py-1 text-sm"
                      placeholder={`max ${pending}`}
                    />
                    <span className="text-xs text-gray-500">/ {pending} pending</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={handleReceive} disabled={submittingReceive} className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50">{submittingReceive ? 'Receiving...' : 'Receive'}</button>
              <button type="button" onClick={() => { setShowReceiveForm(false); setReceiveQuantities({}); }} className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
