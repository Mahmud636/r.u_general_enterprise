// frontend/src/pages/stock/StockOverviewPage.tsx
import { useMemo, useState } from "react";
import { Warehouse, AlertTriangle, PackageX, DollarSign, Wrench } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useStockOverview } from "../../hooks/useStock";
import { getErrorMessage } from "../../api/client";
import { Badge } from "../../components/Badge";
import { Card, CardBody } from "../../components/Card";
import { EmptyState } from "../../components/EmptyState";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { formatNaira, formatQty } from "../../utils/format";
import type { StockOverviewItem } from "../../api/stock";
import { StockAdjustmentModal } from "../../components/StockAdjustmentModal";

export function StockOverviewPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMINISTRATOR";

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "in" | "low" | "out">("");
  const [adjustTarget, setAdjustTarget] = useState<StockOverviewItem | null>(null);

  const { data, isLoading, isError, error } = useStockOverview({
    q: search.trim() || undefined,
    status: statusFilter || undefined,
  });

  const totals = useMemo(() => {
    if (!data) return { value: 0, items: 0, low: 0, out: 0 };
    return {
      value: data.items.reduce((s, i) => s + parseFloat(i.stock_value), 0),
      items: data.items.length,
      low: data.items.filter((i) => i.is_low_stock).length,
      out: data.items.filter((i) => i.is_out_of_stock).length,
    };
  }, [data]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Stock Overview</h1>
        <p className="text-sm text-gray-500 mt-1">
          Real-time inventory snapshot.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardBody className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase">Total Value</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatNaira(totals.value)}
              </p>
              <p className="text-xs text-gray-400 mt-1">at average cost</p>
            </div>
            <div className="rounded-lg bg-brand-50 p-2">
              <DollarSign className="h-5 w-5 text-brand-600" />
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase">Items</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{totals.items}</p>
              <p className="text-xs text-gray-400 mt-1">in inventory</p>
            </div>
            <div className="rounded-lg bg-blue-50 p-2">
              <Warehouse className="h-5 w-5 text-blue-600" />
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase">Low Stock</p>
              <p className="text-2xl font-bold text-yellow-700 mt-1">{totals.low}</p>
              <p className="text-xs text-gray-400 mt-1">at or below min</p>
            </div>
            <div className="rounded-lg bg-yellow-50 p-2">
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase">Out of Stock</p>
              <p className="text-2xl font-bold text-red-700 mt-1">{totals.out}</p>
              <p className="text-xs text-gray-400 mt-1">need restocking</p>
            </div>
            <div className="rounded-lg bg-red-50 p-2">
              <PackageX className="h-5 w-5 text-red-600" />
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Filters + table */}
      <Card>
        <div className="px-5 py-3 border-b border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
          >
            <option value="">All statuses</option>
            <option value="in">In stock</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
          </select>
        </div>

        <CardBody className="p-0">
          {isLoading ? (
            <LoadingSpinner />
          ) : isError ? (
            <div className="p-6 text-sm text-red-600">
              Failed to load stock: {getErrorMessage(error)}
            </div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              icon={<Warehouse className="h-7 w-7" />}
              title="No products to show"
              description="Add products or clear your filters."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Stock</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Min</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Avg Cost</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Value</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    {isAdmin && (
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {data.items.map((item) => (
                    <tr key={item.product_id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">
                        {item.name}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {item.category || "—"}
                      </td>
                      <td className="px-4 py-3 text-sm text-right font-medium text-gray-900">
                        {formatQty(item.current_stock)} {item.base_unit}
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-gray-500">
                        {formatQty(item.minimum_stock)}
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-gray-600">
                        {formatNaira(item.average_cost)}
                      </td>
                      <td className="px-4 py-3 text-sm text-right font-semibold text-gray-900">
                        {formatNaira(item.stock_value)}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {item.is_out_of_stock ? (
                          <Badge variant="danger">Out</Badge>
                        ) : item.is_low_stock ? (
                          <Badge variant="warning">Low</Badge>
                        ) : (
                          <Badge variant="success">OK</Badge>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-sm text-right">
                          <button
                            onClick={() => setAdjustTarget(item)}
                            className="text-brand-600 hover:text-brand-800"
                            title="Adjust stock"
                          >
                            <Wrench className="h-4 w-4 inline" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      {adjustTarget && (
        <StockAdjustmentModal
          open={!!adjustTarget}
          onClose={() => setAdjustTarget(null)}
          product={adjustTarget}
        />
      )}
    </div>
  );
}