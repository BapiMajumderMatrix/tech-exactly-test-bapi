import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { productService } from '@/services/productService';
import { useSocket } from '@/hooks/useSocket';
import type { Product, ProductVariant } from '@/types/product';
import { VariantTable } from '@/components/products/VariantTable';
import { VariantForm } from '@/components/products/VariantForm';
import { StockMovementForm } from '@/components/products/StockMovementForm';
import { StockHistory } from '@/components/products/StockHistory';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ErrorMessage } from '@/components/common/ErrorMessage';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';

type ViewMode = 'variants' | 'addVariant' | 'editVariant' | 'stockHistory' | 'stockMovement';
type VariantAction = { mode: 'editVariant' | 'stockHistory' | 'stockMovement'; sku: string } | null;

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('variants');
  const [variantAction, setVariantAction] = useState<VariantAction>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ sku: string; isOpen: boolean }>({
    sku: '',
    isOpen: false,
  });

  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === 'Owner' || user?.role === 'Manager';
  const socket = useSocket();

  useEffect(() => {
    if (id) {
      fetchProduct();
    }
  }, [id]);

  useEffect(() => {
    if (!socket) return;

    const handleStockUpdate = (data: {
      productId: string;
      variantSku: string;
      newStock: number;
    }) => {
      if (data.productId === id && product) {
        // Update variant stock in real-time
        setProduct({
          ...product,
          variants: product.variants.map((v) =>
            v.sku === data.variantSku ? { ...v, stock: data.newStock } : v
          ),
        });
      }
    };

    socket.on('stock-updated', handleStockUpdate);

    return () => {
      socket.off('stock-updated', handleStockUpdate);
    };
  }, [socket, id, product]);

  const fetchProduct = async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const data = await productService.getProduct(id);
      setProduct(data);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load product');
    } finally {
      setLoading(false);
    }
  };

  const handleAddVariant = async (variantData: Omit<ProductVariant, 'stock'> & { stock?: number }) => {
    if (!id) return;
    try {
      await productService.addVariant(id, {
        sku: variantData.sku,
        attributes: variantData.attributes || {},
        stock: variantData.stock || 0,
        price: variantData.price || 0,
        cost: variantData.cost,
      });
      setViewMode('variants');
      fetchProduct();
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to add variant');
    }
  };

  const handleUpdateVariant = async (sku: string, variantData: Partial<ProductVariant>) => {
    if (!id) return;
    try {
      await productService.updateVariant(id, sku, variantData);
      setViewMode('variants');
      setVariantAction(null);
      fetchProduct();
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to update variant');
    }
  };

  const handleDeleteVariant = async () => {
    if (!id || !deleteConfirm.sku) return;
    try {
      await productService.deleteVariant(id, deleteConfirm.sku);
      setDeleteConfirm({ sku: '', isOpen: false });
      fetchProduct();
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to delete variant');
    }
  };

  const handleRecordMovement = async (data: {
    type: 'purchase' | 'sale' | 'return' | 'adjustment';
    quantity: number;
    reason?: string;
  }) => {
    if (!id || !variantAction?.sku) return;
    try {
      await productService.recordStockMovement(id, variantAction.sku, data);
      setViewMode('variants');
      setVariantAction(null);
      fetchProduct();
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to record stock movement');
    }
  };

  const handleDeleteProduct = async () => {
    if (!id) return;
    try {
      await productService.deleteProduct(id);
      navigate('/products');
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to delete product');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <LoadingSpinner className="py-20" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <ErrorMessage
            message={error || 'Product not found'}
            onRetry={fetchProduct}
          />
        </div>
      </div>
    );
  }

  const selectedVariant = variantAction
    ? product.variants.find((v) => v.sku === variantAction.sku)
    : null;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link to="/products" className="text-sm text-gray-600 hover:text-gray-900">
              ← Back to Products
            </Link>
            <h1 className="text-lg font-semibold text-gray-900">{product.name}</h1>
          </div>
          {canManage && (
            <div className="flex items-center gap-4">
              <Link
                to={`/products/${id}/edit`}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Edit Product
              </Link>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 rounded-lg border border-gray-200 bg-white p-6">
          <h2 className="text-lg font-medium text-gray-900">Product Details</h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-gray-500">Name</dt>
              <dd className="mt-1 text-sm text-gray-900">{product.name}</dd>
            </div>
            {product.category && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Category</dt>
                <dd className="mt-1 text-sm text-gray-900">{product.category}</dd>
              </div>
            )}
            {product.description && (
              <div className="sm:col-span-2">
                <dt className="text-sm font-medium text-gray-500">Description</dt>
                <dd className="mt-1 text-sm text-gray-900">{product.description}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-medium text-gray-900">Variants</h2>
            {canManage && viewMode === 'variants' && (
              <button
                onClick={() => setViewMode('addVariant')}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Add Variant
              </button>
            )}
          </div>

          {viewMode === 'variants' && (
            <VariantTable
              product={product}
              onEditVariant={canManage ? (sku) => setVariantAction({ mode: 'editVariant', sku }) : undefined}
              onDeleteVariant={canManage ? (sku) => setDeleteConfirm({ sku, isOpen: true }) : undefined}
              onViewStockHistory={(sku) => setVariantAction({ mode: 'stockHistory', sku })}
              onRecordMovement={canManage ? (sku) => setVariantAction({ mode: 'stockMovement', sku }) : undefined}
            />
          )}

          {viewMode === 'addVariant' && (
            <div className="border-t border-gray-200 pt-4">
              <VariantForm
                onSubmit={handleAddVariant}
                onCancel={() => setViewMode('variants')}
              />
            </div>
          )}

          {viewMode === 'editVariant' && selectedVariant && (
            <div className="border-t border-gray-200 pt-4">
              <VariantForm
                variant={selectedVariant}
                isEditing
                onSubmit={(data) => handleUpdateVariant(selectedVariant.sku, data)}
                onCancel={() => {
                  setViewMode('variants');
                  setVariantAction(null);
                }}
              />
            </div>
          )}

          {variantAction?.mode === 'stockHistory' && (
            <div className="border-t border-gray-200 pt-4">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-md font-medium text-gray-900">
                  Stock History - {variantAction.sku}
                </h3>
                <button
                  onClick={() => {
                    setVariantAction(null);
                    setViewMode('variants');
                  }}
                  className="text-sm text-gray-600 hover:text-gray-900"
                >
                  ← Back
                </button>
              </div>
              <StockHistory productId={id!} variantSku={variantAction.sku} />
            </div>
          )}

          {variantAction?.mode === 'stockMovement' && selectedVariant && (
            <div className="border-t border-gray-200 pt-4">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-md font-medium text-gray-900">
                  Record Stock Movement - {variantAction.sku}
                </h3>
                <button
                  onClick={() => {
                    setVariantAction(null);
                    setViewMode('variants');
                  }}
                  className="text-sm text-gray-600 hover:text-gray-900"
                >
                  ← Back
                </button>
              </div>
              <StockMovementForm
                currentStock={selectedVariant.stock}
                onSubmit={handleRecordMovement}
                onCancel={() => {
                  setVariantAction(null);
                  setViewMode('variants');
                }}
              />
            </div>
          )}
        </div>

        {canManage && (
          <div className="mt-6">
            <button
              onClick={() => {
                if (confirm('Are you sure you want to delete this product?')) {
                  handleDeleteProduct();
                }
              }}
              className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
            >
              Delete Product
            </button>
          </div>
        )}
      </main>

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title="Delete Variant"
        message={`Are you sure you want to delete variant ${deleteConfirm.sku}? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDeleteVariant}
        onCancel={() => setDeleteConfirm({ sku: '', isOpen: false })}
      />
    </div>
  );
}
