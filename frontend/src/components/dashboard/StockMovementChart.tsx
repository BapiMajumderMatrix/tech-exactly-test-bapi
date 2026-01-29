import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  BarController,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import type { StockMovementsResponse } from '@/types/dashboard';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  BarController,
  Title,
  Tooltip,
  Legend
);

interface StockMovementChartProps {
  data: StockMovementsResponse['data'] | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function StockMovementChart({ data, loading, error, onRetry }: StockMovementChartProps) {
  if (loading) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <h3 className="text-sm font-medium text-gray-900">Stock movements (7 days)</h3>
        <div className="mt-4 h-64 animate-pulse rounded bg-gray-100" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6">
        <h3 className="text-sm font-medium text-red-900">Stock movements (7 days)</h3>
        <p className="mt-2 text-sm text-red-700">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 text-sm font-medium text-red-800 hover:text-red-900"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  if (!data?.movements?.labels?.length) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <h3 className="text-sm font-medium text-gray-900">Stock movements (7 days)</h3>
        <p className="mt-4 text-sm text-gray-500">No movement data for this period.</p>
      </div>
    );
  }

  const { labels, datasets } = data.movements;
  const chartData = {
    labels: labels.map((d) => {
      const [y, m, day] = d.split('-');
      return `${m}/${day}`;
    }),
    datasets: [
      {
        label: 'Purchase',
        data: datasets.purchase || [],
        backgroundColor: 'rgba(34, 197, 94, 0.7)',
      },
      {
        label: 'Sale',
        data: datasets.sale || [],
        backgroundColor: 'rgba(59, 130, 246, 0.7)',
      },
      {
        label: 'Return',
        data: datasets.return || [],
        backgroundColor: 'rgba(251, 191, 36, 0.7)',
      },
      {
        label: 'Adjustment',
        data: datasets.adjustment || [],
        backgroundColor: 'rgba(156, 163, 175, 0.7)',
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top' as const },
      title: { display: false },
    },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, ticks: { stepSize: 1 } },
    },
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6">
      <h3 className="text-sm font-medium text-gray-900">Stock movements ({data.period})</h3>
      <div className="mt-4 h-64">
        <Bar data={chartData} options={options} />
      </div>
    </div>
  );
}
