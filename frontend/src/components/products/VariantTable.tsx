import { useState } from 'react';
import type { Product } from '@/types/product';
import { useAuthStore } from '@/stores/authStore';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';

interface VariantTableProps {
  product: Product;
  onEditVariant?: (sku: string) => void;
  onDeleteVariant?: (sku: string) => void;
  onViewStockHistory?: (sku: string) => void;
  onRecordMovement?: (sku: string) => void;
}

export function VariantTable({
  product,
  onEditVariant,
  onDeleteVariant,
  onViewStockHistory,
  onRecordMovement,
}: VariantTableProps) {
  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === 'Owner' || user?.role === 'Manager';
  const [deleteConfirm, setDeleteConfirm] = useState<{ sku: string; isOpen: boolean }>({
    sku: '',
    isOpen: false,
  });

  const handleDeleteClick = (sku: string) => {
    if (product.variants.length === 1) {
      alert('Cannot delete the last variant. A product must have at least one variant.');
      return;
    }
    setDeleteConfirm({ sku, isOpen: true });
  };

  const handleDeleteConfirm = () => {
    if (onDeleteVariant && deleteConfirm.sku) {
      onDeleteVariant(deleteConfirm.sku);
    }
    setDeleteConfirm({ sku: '', isOpen: false });
  };

  const formatAttributes = (attributes: Record<string, string>) => {
    return Object.entries(attributes)
      .map(([key, value]) => `${key}: ${value}`)
      .join(', ') || 'N/A';
  };

  return (
    <>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                SKU
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                Attributes
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                Stock
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                Price
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                Cost
              </th>
              {canManage && (
                <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {product.variants.map((variant) => {
              const isLowStock = variant.stock < 10;
              return (
                <tr key={variant.sku} className="hover:bg-gray-50">
                  <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                    {variant.sku}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                    {formatAttributes(variant.attributes)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm">
                    <span className={isLowStock ? 'font-medium text-red-600' : 'text-gray-900'}>
                      {variant.stock}
                    </span>
                    {isLowStock && (
                      <span className="ml-1 text-xs text-red-500">(Low)</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                    ${variant.price.toFixed(2)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                    {variant.cost ? `$${variant.cost.toFixed(2)}` : '-'}
                  </td>
                  {canManage && (
                    <td className="whitespace-nowrap px-6 py-4 text-right text-sm font-medium">
                      {onRecordMovement && (
                        <button
                          onClick={() => onRecordMovement(variant.sku)}
                          className="text-indigo-600 hover:text-indigo-900"
                        >
                          Record Movement
                        </button>
                      )}
                      {onViewStockHistory && (
                        <>
                          {onRecordMovement && ' | '}
                          <button
                            onClick={() => onViewStockHistory(variant.sku)}
                            className="text-indigo-600 hover:text-indigo-900"
                          >
                            History
                          </button>
                        </>
                      )}
                      {onEditVariant && (
                        <>
                          {(onRecordMovement || onViewStockHistory) && ' | '}
                          <button
                            onClick={() => onEditVariant(variant.sku)}
                            className="text-indigo-600 hover:text-indigo-900"
                          >
                            Edit
                          </button>
                        </>
                      )}
                      {onDeleteVariant && (
                        <>
                          {(onRecordMovement || onViewStockHistory || onEditVariant) && ' | '}
                          <button
                            onClick={() => handleDeleteClick(variant.sku)}
                            className="text-red-600 hover:text-red-900"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title="Delete Variant"
        message={`Are you sure you want to delete variant ${deleteConfirm.sku}? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteConfirm({ sku: '', isOpen: false })}
      />
    </>
  );
}
