import { Link } from 'react-router-dom';
import type { Product } from '@/types/product';
import { useAuthStore } from '@/stores/authStore';

interface ProductTableProps {
  products: Product[];
  onDelete?: (id: string) => void;
}

export function ProductTable({ products, onDelete }: ProductTableProps) {
  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === 'Owner' || user?.role === 'Manager';

  const getTotalStock = (product: Product) => {
    return product.variants.reduce((sum, variant) => sum + variant.stock, 0);
  };

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Product
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Category
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Variants
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Total Stock
            </th>
            <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white">
          {products.map((product) => (
            <tr key={product._id} className="hover:bg-gray-50">
              <td className="whitespace-nowrap px-6 py-4">
                <div>
                  <Link
                    to={`/products/${product._id}`}
                    className="text-sm font-medium text-indigo-600 hover:text-indigo-900"
                  >
                    {product.name}
                  </Link>
                  {product.description && (
                    <p className="text-xs text-gray-500">{product.description}</p>
                  )}
                </div>
              </td>
              <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                {product.category || '-'}
              </td>
              <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                {product.variants.length}
              </td>
              <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                {getTotalStock(product)}
              </td>
              <td className="whitespace-nowrap px-6 py-4 text-right text-sm font-medium">
                <Link
                  to={`/products/${product._id}`}
                  className="text-indigo-600 hover:text-indigo-900"
                >
                  View
                </Link>
                {canManage && (
                  <>
                    {' | '}
                    <Link
                      to={`/products/${product._id}/edit`}
                      className="text-indigo-600 hover:text-indigo-900"
                    >
                      Edit
                    </Link>
                    {onDelete && (
                      <>
                        {' | '}
                        <button
                          onClick={() => onDelete(product._id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
