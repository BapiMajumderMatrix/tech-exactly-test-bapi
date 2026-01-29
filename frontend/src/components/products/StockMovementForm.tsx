import { useState } from 'react';
import type { StockMovementType } from '@/types/product';

interface StockMovementFormProps {
  currentStock: number;
  onSubmit: (data: { type: StockMovementType; quantity: number; reason?: string }) => void;
  onCancel: () => void;
}

export function StockMovementForm({
  currentStock,
  onSubmit,
  onCancel,
}: StockMovementFormProps) {
  const [type, setType] = useState<StockMovementType>('purchase');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseInt(quantity);
    if (isNaN(qty) || qty === 0) {
      alert('Please enter a valid non-zero quantity');
      return;
    }

    // For sale/return, quantity should be negative or positive based on type
    let finalQuantity = qty;
    if (type === 'sale') {
      finalQuantity = -Math.abs(qty);
    } else if (type === 'return') {
      finalQuantity = Math.abs(qty);
    } else if (type === 'purchase') {
      finalQuantity = Math.abs(qty);
    }

    onSubmit({
      type,
      quantity: finalQuantity,
      reason: reason.trim() || undefined,
    });
  };

  const getNewStock = () => {
    const qty = parseInt(quantity) || 0;
    if (type === 'sale') {
      return currentStock - Math.abs(qty);
    } else if (type === 'return' || type === 'purchase') {
      return currentStock + Math.abs(qty);
    }
    return currentStock;
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="type" className="block text-sm font-medium text-gray-700">
          Movement Type *
        </label>
        <select
          id="type"
          required
          value={type}
          onChange={(e) => setType(e.target.value as StockMovementType)}
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="purchase">Purchase (Increase)</option>
          <option value="sale">Sale (Decrease)</option>
          <option value="return">Return (Increase)</option>
          <option value="adjustment">Adjustment</option>
        </select>
      </div>

      <div>
        <label htmlFor="quantity" className="block text-sm font-medium text-gray-700">
          Quantity *
        </label>
        <input
          id="quantity"
          type="number"
          min="1"
          required
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
        <p className="mt-1 text-xs text-gray-500">
          Current stock: {currentStock} → New stock: {getNewStock()}
        </p>
        {getNewStock() < 0 && (
          <p className="mt-1 text-xs text-red-600">Warning: This will result in negative stock!</p>
        )}
      </div>

      <div>
        <label htmlFor="reason" className="block text-sm font-medium text-gray-700">
          Reason (Optional)
        </label>
        <textarea
          id="reason"
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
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
          Record Movement
        </button>
      </div>
    </form>
  );
}
