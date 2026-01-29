import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { productService } from '@/services/productService';
import type { ProductVariant } from '@/types/product';
import { VariantForm } from '@/components/products/VariantForm';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ErrorMessage } from '@/components/common/ErrorMessage';

export function ProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = !!id;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [variants, setVariants] = useState<Array<{
    sku?: string;
    attributes?: Record<string, string>;
    stock?: number;
    price?: number;
    cost?: number;
  }>>([]);
  const [editingVariantIndex, setEditingVariantIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isEditing && id) {
      fetchProduct();
    }
  }, [id, isEditing]);

  const fetchProduct = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const product = await productService.getProduct(id);
      setName(product.name);
      setDescription(product.description || '');
      setCategory(product.category || '');
      setVariants(
        product.variants.map((v) => ({
          sku: v.sku,
          attributes: v.attributes,
          stock: v.stock,
          price: v.price,
          cost: v.cost,
        }))
      );
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load product');
    } finally {
      setLoading(false);
    }
  };

  const handleAddVariant = (variantData: {
    sku: string;
    attributes: Record<string, string>;
    stock?: number;
    price: number;
    cost?: number;
  }) => {
    if (editingVariantIndex !== null && editingVariantIndex < variants.length) {
      // Update existing variant
      const newVariants = [...variants];
      newVariants[editingVariantIndex] = variantData;
      setVariants(newVariants);
      setEditingVariantIndex(null);
    } else {
      // Add new variant
      setVariants([...variants, variantData]);
      setEditingVariantIndex(null);
    }
  };

  const handleRemoveVariant = (index: number) => {
    if (variants.length === 1) {
      alert('A product must have at least one variant');
      return;
    }
    setVariants(variants.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (variants.length === 0) {
      alert('Please add at least one variant');
      return;
    }

    try {
      setSaving(true);
      setError(null);

      if (isEditing && id) {
        await productService.updateProduct(id, {
          name,
          description: description || undefined,
          category: category || undefined,
        });
        navigate(`/products/${id}`);
      } else {
        const validVariants = variants
          .filter((v) => v.sku && v.price !== undefined)
          .map((v) => ({
            sku: v.sku!,
            attributes: v.attributes || {},
            stock: v.stock || 0,
            price: v.price!,
            cost: v.cost,
          }));
        
        if (validVariants.length === 0) {
          alert('Please add at least one valid variant');
          return;
        }

        const product = await productService.createProduct({
          name,
          description: description || undefined,
          category: category || undefined,
          variants: validVariants,
        });
        navigate(`/products/${product._id}`);
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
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
          <h1 className="text-lg font-semibold text-gray-900">
            {isEditing ? 'Edit Product' : 'New Product'}
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        {error && <ErrorMessage message={error} className="mb-4" />}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="rounded-lg border border-gray-200 bg-white p-6">
            <h2 className="mb-4 text-lg font-medium text-gray-900">Product Information</h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                  Product Name *
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="description" className="block text-sm font-medium text-gray-700">
                  Description
                </label>
                <textarea
                  id="description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="category" className="block text-sm font-medium text-gray-700">
                  Category
                </label>
                <input
                  id="category"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-gray-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-medium text-gray-900">Variants *</h2>
              {editingVariantIndex === null && (
                <button
                  type="button"
                  onClick={() => setEditingVariantIndex(variants.length)}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Add Variant
                </button>
              )}
            </div>

            {variants.length === 0 && !isEditing && (
              <p className="text-sm text-gray-500">Add at least one variant to continue</p>
            )}

            {variants.map((variant, index) => {
              const hasValidData = variant.sku && variant.price !== undefined;
              return (
                <div key={index} className="mb-4 rounded border border-gray-200 p-4">
                  {editingVariantIndex === index ? (
                    <VariantForm
                      variant={hasValidData ? (variant as ProductVariant) : undefined}
                      isEditing={!!hasValidData}
                      onSubmit={(data) => {
                        handleAddVariant(data);
                      }}
                      onCancel={() => {
                        if (!variant.sku) {
                          setVariants(variants.filter((_, i) => i !== index));
                        }
                        setEditingVariantIndex(null);
                      }}
                    />
                  ) : (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{variant.sku || 'New Variant'}</p>
                        <p className="text-sm text-gray-500">
                          Stock: {variant.stock || 0} | Price: ${variant.price?.toFixed(2) || '0.00'}
                          {variant.cost && ` | Cost: $${variant.cost.toFixed(2)}`}
                        </p>
                        {variant.attributes && Object.keys(variant.attributes).length > 0 && (
                          <p className="text-xs text-gray-400">
                            {Object.entries(variant.attributes)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(', ')}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingVariantIndex(index)}
                          className="text-indigo-600 hover:text-indigo-900"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveVariant(index)}
                          className="text-red-600 hover:text-red-900"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {editingVariantIndex === variants.length && (
              <div className="mb-4 rounded border border-gray-200 p-4">
                <VariantForm
                  onSubmit={(data) => {
                    handleAddVariant(data);
                    setEditingVariantIndex(null);
                  }}
                  onCancel={() => setEditingVariantIndex(null)}
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || variants.length === 0}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEditing ? 'Update Product' : 'Create Product'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
