import { useState } from 'react';
import type { ProductVariant, VariantAttributes } from '@/types/product';

interface VariantFormProps {
  variant?: ProductVariant;
  onSubmit: (variant: Omit<ProductVariant, 'stock'> & { stock?: number }) => void;
  onCancel: () => void;
  isEditing?: boolean;
}

export function VariantForm({ variant, onSubmit, onCancel, isEditing = false }: VariantFormProps) {
  const [sku, setSku] = useState(variant?.sku || '');
  const [stock, setStock] = useState(variant?.stock?.toString() || '0');
  const [price, setPrice] = useState(variant?.price?.toString() || '');
  const [cost, setCost] = useState(variant?.cost?.toString() || '');
  const [attributes, setAttributes] = useState<VariantAttributes>(
    variant?.attributes || {}
  );
  const [newAttributeKey, setNewAttributeKey] = useState('');
  const [newAttributeValue, setNewAttributeValue] = useState('');

  const handleAddAttribute = () => {
    if (newAttributeKey.trim() && newAttributeValue.trim()) {
      setAttributes({
        ...attributes,
        [newAttributeKey.trim()]: newAttributeValue.trim(),
      });
      setNewAttributeKey('');
      setNewAttributeValue('');
    }
  };

  const handleRemoveAttribute = (key: string) => {
    const newAttrs = { ...attributes };
    delete newAttrs[key];
    setAttributes(newAttrs);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      sku: sku.trim(),
      attributes,
      stock: parseInt(stock) || 0,
      price: parseFloat(price) || 0,
      cost: cost ? parseFloat(cost) : undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="sku" className="block text-sm font-medium text-gray-700">
          SKU *
        </label>
        <input
          id="sku"
          type="text"
          required
          value={sku}
          onChange={(e) => setSku(e.target.value)}
          disabled={isEditing}
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700">Attributes</label>
        <div className="mt-1 space-y-2">
          {Object.entries(attributes).map(([key, value]) => (
            <div key={key} className="flex items-center gap-2">
              <span className="rounded bg-gray-100 px-2 py-1 text-sm">
                {key}: {value}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveAttribute(key)}
                className="text-red-600 hover:text-red-900"
              >
                ×
              </button>
            </div>
          ))}
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Key (e.g., size)"
              value={newAttributeKey}
              onChange={(e) => setNewAttributeKey(e.target.value)}
              className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <input
              type="text"
              placeholder="Value (e.g., M)"
              value={newAttributeValue}
              onChange={(e) => setNewAttributeValue(e.target.value)}
              className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={handleAddAttribute}
              className="rounded-md bg-gray-100 px-3 py-2 text-sm text-gray-700 hover:bg-gray-200"
            >
              Add
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label htmlFor="stock" className="block text-sm font-medium text-gray-700">
            Stock *
          </label>
          <input
            id="stock"
            type="number"
            min="0"
            required
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label htmlFor="price" className="block text-sm font-medium text-gray-700">
            Price *
          </label>
          <input
            id="price"
            type="number"
            min="0"
            step="0.01"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label htmlFor="cost" className="block text-sm font-medium text-gray-700">
            Cost
          </label>
          <input
            id="cost"
            type="number"
            min="0"
            step="0.01"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          {isEditing ? 'Update' : 'Add'} Variant
        </button>
      </div>
    </form>
  );
}
