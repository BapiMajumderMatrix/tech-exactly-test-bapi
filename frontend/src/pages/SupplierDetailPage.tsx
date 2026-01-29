import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { supplierService } from '@/services/supplierService';
import type { Supplier } from '@/types/supplier';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ErrorMessage } from '@/components/common/ErrorMessage';

export function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === 'Owner' || user?.role === 'Manager';

  useEffect(() => {
    if (id) supplierService.getSupplier(id).then(setSupplier).catch((err: any) => setError(err.response?.data?.error?.message || 'Failed to load supplier')).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="min-h-screen bg-gray-50"><LoadingSpinner className="py-20" /></div>;
  if (error || !supplier) return <div className="min-h-screen bg-gray-50 p-8"><ErrorMessage message={error || 'Supplier not found'} onRetry={() => id && supplierService.getSupplier(id).then(setSupplier)} /></div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link to="/suppliers" className="text-sm text-gray-600 hover:text-gray-900">← Suppliers</Link>
            <h1 className="text-lg font-semibold text-gray-900">{supplier.name}</h1>
          </div>
          {canManage && (
            <div className="flex gap-2">
              <Link to={`/purchase-orders/new?supplierId=${supplier._id}`} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">New Purchase Order</Link>
              <Link to={`/suppliers/${supplier._id}/edit`} className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Edit</Link>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-lg border border-gray-200 bg-white p-6">
          <h2 className="text-lg font-medium text-gray-900">Details</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><dt className="text-sm text-gray-500">Status</dt><dd><span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${supplier.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>{supplier.isActive ? 'Active' : 'Inactive'}</span></dd></div>
            {supplier.contactInfo?.email && <div><dt className="text-sm text-gray-500">Email</dt><dd className="text-sm text-gray-900">{supplier.contactInfo.email}</dd></div>}
            {supplier.contactInfo?.phone && <div><dt className="text-sm text-gray-500">Phone</dt><dd className="text-sm text-gray-900">{supplier.contactInfo.phone}</dd></div>}
            {supplier.contactInfo?.address && <div className="sm:col-span-2"><dt className="text-sm text-gray-500">Address</dt><dd className="text-sm text-gray-900">{supplier.contactInfo.address}</dd></div>}
            {supplier.notes && <div className="sm:col-span-2"><dt className="text-sm text-gray-500">Notes</dt><dd className="text-sm text-gray-900">{supplier.notes}</dd></div>}
          </dl>
        </div>
        <div className="mt-6">
          <Link to={`/purchase-orders?supplierId=${supplier._id}`} className="text-sm text-indigo-600 hover:text-indigo-900">View purchase orders for this supplier →</Link>
        </div>
      </main>
    </div>
  );
}
