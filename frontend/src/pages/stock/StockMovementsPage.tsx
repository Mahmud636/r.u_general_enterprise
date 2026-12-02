// frontend/src/pages/stock/StockMovementsPage.tsx
import { useState } from "react";
import { History, Filter } from "lucide-react";

import { useMovements } from "../../hooks/useStock";
import { useProducts } from "../../hooks/useProducts";
import { getErrorMessage } from "../../api/client";
import { Badge } from "../../components/Badge";
import { EmptyState } from "../../components/EmptyState";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { Pagination } from "../../components/Pagination";
import { Card, CardBody } from "../../components/Card";
import { formatQty, formatDateTime, formatNaira } from "../../utils/format";
import type { MovementType } from "../../api/stock";

const MOVEMENT_LABELS: Record<MovementType, string> = {
  PURCHASE_IN: "Purchase In",
  SALE_OUT: "Sale Out",
  CUSTOMER_RETURN_IN: "Customer Return",
  DAMAGE_OUT: "Damage Out",
  EXPIRY_OUT: "Expiry Out",
  ADJUSTMENT_IN: "Adjustment In",
  ADJUSTMENT_OUT: "Adjustment Out",
  PURCHASE_RETURN_OUT: "Purchase Return",
};

const MOVEMENT_VARIANTS: Record<MovementType, "success" | "danger" | "warning" | "info" | "neutral"> = {
  PURCHASE_IN: "success",
  SALE_OUT: "info",
  CUSTOMER_RETURN_IN: "success",
  DAMAGE_OUT: "danger",
  EXPIRY_OUT: "danger",
  ADJUSTMENT_IN: "success",
  ADJUSTMENT_OUT: "warning",
  PURCHASE_RETURN_OUT: "danger",
};

export function StockMovementsPage() {
  const [page, setPage] = useState(1);
  const [productId, setProductId] = useState<number | "">("");
  const [movementType, setMovementType] = useState<string>("");

  const { data: productsData } = useProducts({ active_only: false, per_page: 100 });

  const params = {
    page,
    per_page: 50,
    product_id: productId === "" ? undefined : Number(productId),
    movement_type: movementType || undefined,
  };
  const { data, isLoading, isError, error } = useMovements(params);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Stock Movements</h1>
        <p className="text-sm text-gray-500 mt-1">
          Complete audit trail of every stock change.
        </p>
      </div>

      <Card>
        <div className="px-5 py-3 border-b border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1 flex items-center gap-1">
              <Filter className="h-3 w-3" /> Product
            </label>
            <select
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value === "" ? "" : Number(e.target.value));
                setPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
            >
              <option value="">All products</option>
              {productsData?.items.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1 flex items-center gap-1">
              <Filter className="h-3 w-3" /> Movement Type
            </label>
            <select
              value={movementType}
              onChange={(e) => {
                setMovementType(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
            >
              <option value="">All types</option>
              {Object.entries(MOVEMENT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        <CardBody className="p-0">
          {isLoading ? (
            <LoadingSpinner />
          ) : isError ? (
            <div className="p-6 text-sm text-red-600">
              Failed to load movements: {getErrorMessage(error)}
            </div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              icon={<History className="h-7 w-7" />}
              title="No stock movements yet"
              description="Movements are recorded automatically when you receive purchases or make adjustments."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Change</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Stock After</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Unit Cost</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reference</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {data.items.map((m) => {
                    const isPositive = parseFloat(m.quantity_change) > 0;
                    return (
                      <tr key={m.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">
                          {formatDateTime(m.created_at)}
                        </td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">
                          {m.product_name}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <Badge variant={MOVEMENT_VARIANTS[m.movement_type]}>
                            {MOVEMENT_LABELS[m.movement_type]}
                          </Badge>
                        </td>
                        <td
                          className={`px-4 py-3 text-sm text-right font-medium ${
                            isPositive ? "text-green-600" : "text-red-600"
                          }`}
                        >
                          {isPositive ? "+" : ""}
                          {formatQty(m.quantity_change)}
                        </td>
                        <td className="px-4 py-3 text-sm text-right text-gray-700">
                          {formatQty(m.stock_after)}
                        </td>
                        <td className="px-4 py-3 text-sm text-right text-gray-600">
                          {m.unit_cost ? formatNaira(m.unit_cost) : "—"}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500 font-mono">
                          {m.reference_type && m.reference_id
                            ? `${m.reference_type}-${m.reference_id}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500 max-w-xs truncate">
                          {m.notes || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>

        {data && data.items.length > 0 && (
          <div className="px-5 py-3 border-t border-gray-200">
            <Pagination
              page={data.pagination.page}
              pages={data.pagination.pages}
              total={data.pagination.total}
              perPage={data.pagination.per_page}
              onPageChange={setPage}
            />
          </div>
        )}
      </Card>
    </div>
  );
}