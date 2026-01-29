import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { supplierService } from '@/services/supplierService';
import { productService } from '@/services/productService';
import { purchaseOrderService } from '@/services/purchaseOrderService';
import type { Supplier } from '@/types/supplier';
import type { Product, ProductVariant } from '@/types/product';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ErrorMessage } from '@/components/common/ErrorMessage';

type LineItem = { productId: string; productName: string; variantSku: string; quantity: number; expectedPrice: number };

export function PurchaseOrderFormPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedSupplierId = searchParams.get('supplierId') || '';

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [supplierId, setSupplierId] = useState(preselectedSupplierId);
  const [lines, setLines] = useState<LineItem[]>([]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedSupplierId) setSupplierId(preselectedSupplierId);
  }, [preselectedSupplierId]);

  useEffect(() => {
    Promise.all([
      supplierService.getSuppliers({ limit: 500 }).then((d) => d.suppliers),
      productService.getProducts({ limit: 500 }).then((d) => d.products),
    ])
      .then(([s, p]) => {
        setSuppliers(s);
        setProducts(p);
      })
      .catch((err: any) => setError(err.response?.data?.error?.message || 'Failed to load data'))
      .finally(() => setLoading(false));
  }, []);

  const addLine = (product: Product, variant: ProductVariant) => {
    setLines((prev) => [
      ...prev,
      { productId: product._id, productName: product.name, variantSku: variant.sku, quantity: 1, expectedPrice: variant.cost ?? variant.price },
    ]);
  };

  const updateLine = (idx: number, updates: Partial<LineItem>) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...updates } : l)));
  };

  const removeLine = (idx: number) => {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || lines.length === 0) {
      alert('Select a supplier and add at least one line item.');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      const po = await purchaseOrderService.createPurchaseOrder({
        supplierId,
        items: lines.map((l) => ({ productId: l.productId, variantSku: l.variantSku, quantity: l.quantity, expectedPrice: l.expectedPrice })),
        notes: notes.trim() || undefined,
      });
      navigate(`/purchase-orders/${po._id}`);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to create purchase order');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="min-h-screen bg-gray-50"><LoadingSpinner className="py-20" /></div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/purchase-orders" className="text-sm text-gray-600 hover:text-gray-900">← Purchase Orders</Link>
          <h1 className="text-lg font-semibold text-gray-900">New Purchase Order</h1>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        {error && <ErrorMessage message={error} className="mb-4" />}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="rounded-lg border border-gray-200 bg-white p-6">
            <label className="block text-sm font-medium text-gray-700">Supplier *</label>
            <select
              required
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="">Select supplier</option>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="rounded-lg border border-gray-200 bg-white p-6">
            <h2 className="text-sm font-medium text-gray-900 mb-4">Add line items</h2>
            <div className="mb-4 space-y-2">
              {products.map((p) =>
                p.variants?.map((v) => (
                  <button
                    key={`${p._id}-${v.sku}`}
                    type="button"
                    onClick={() => addLine(p, v)}
                    className="block w-full rounded border border-gray-200 bg-gray-50 px-3 py-2 text-left text-sm hover:bg-gray-100"
                  >
                    {p.name} — {v.sku} (${(v.cost ?? v.price).toFixed(2)})
                  </button>
                ))
              )}
            </div>
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50"><tr>
                <th className="px-2 py-2 text-left text-xs font-medium text-gray-500">Product / Variant</th>
                <th className="px-2 py-2 text-left text-xs font-medium text-gray-500">Qty</th>
                <th className="px-2 py-2 text-left text-xs font-medium text-gray-500">Price</th>
                <th className="px-2 py-2 text-right text-xs font-medium text-gray-500">Action</th>
              </tr></thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {lines.map((l, idx) => (
                  <tr key={idx}>
                    <td className="px-2 py-2 text-sm text-gray-900">{l.productName} — {l.variantSku}</td>
                    <td className="px-2 py-2">
                      <input type="number" min={1} value={l.quantity} onChange={(e) => updateLine(idx, { quantity: parseInt(e.target.value, 10) || 1 })} className="w-20 rounded border border-gray-300 px-2 py-1 text-sm" />
                    </td>
                    <td className="px-2 py-2">
                      <input type="number" min={0} step={0.01} value={l.expectedPrice} onChange={(e) => updateLine(idx, { expectedPrice: parseFloat(e.target.value) || 0 })} className="w-24 rounded border border-gray-300 px-2 py-1 text-sm" />
                    </td>
                    <td className="px-2 py-2 text-right">
                      <button type="button" onClick={() => removeLine(idx)} className="text-red-600 hover:text-red-900 text-sm">Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lines.length === 0 && <p className="mt-2 text-sm text-gray-500">Click a product above to add a line.</p>}
          </div>

          <div className="rounded-lg border border-gray-200 bg-white p-6">
            <label className="block text-sm font-medium text-gray-700">Notes</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500" />
          </div>

          <div className="flex justify-end gap-4">
            <Link to="/purchase-orders" className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</Link>
            <button type="submit" disabled={saving || lines.length === 0} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">{saving ? 'Creating...' : 'Create Purchase Order'}</button>
          </div>
        </form>
      </main>
    </div>
  );
}
