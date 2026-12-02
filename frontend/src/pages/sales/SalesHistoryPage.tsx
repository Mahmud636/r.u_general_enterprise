// frontend/src/pages/sales/SalesHistoryPage.tsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, Receipt } from "lucide-react";
import { useSales } from "../../hooks/useSales";
import { useCustomers } from "../../hooks/useCustomers";
import { getErrorMessage } from "../../api/client";
import { Badge } from "../../components/Badge";
import { EmptyState } from "../../components/EmptyState";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { Pagination } from "../../components/Pagination";
import { Card, CardBody } from "../../components/Card";
import { formatNaira, formatDateTime } from "../../utils/format";
import type { SaleStatus } from "../../api/sales";

const STATUS_VARIANTS: Record<SaleStatus, "success" | "warning" | "danger" | "neutral"> = {
  COMPLETED: "success",
  REVERSED: "danger",
  PARTIALLY_REFUNDED: "warning",
};

export function SalesHistoryPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [customerId, setCustomerId] = useState<number | "">("");

  const { data: customersData } = useCustomers({ active_only: false, per_page: 100 });

  const params = {
    page,
    per_page: 20,
    q: search.trim() || undefined,
    status: statusFilter || undefined,
    customer_id: customerId === "" ? undefined : Number(customerId),
  };
  const { data, isLoading, isError, error } = useSales(params);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Sales History</h1>
        <p className="text-sm text-gray-500 mt-1">
          Every transaction from your POS.
        </p>
      </div>

      <Card>
        <div className="px-5 py-3 border-b border-gray-200 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by reference..."
              className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">All statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="REVERSED">Reversed</option>
          </select>
          <select
            value={customerId}
            onChange={(e) => {
              setCustomerId(e.target.value === "" ? "" : Number(e.target.value));
              setPage(1);
            }}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">All customers</option>
            {customersData?.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <CardBody className="p-0">
          {isLoading ? (
            <LoadingSpinner />
          ) : isError ? (
            <div className="p-6 text-sm text-red-600">
              Failed to load sales: {getErrorMessage(error)}
            </div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              icon={<Receipt className="h-7 w-7" />}
              title="No sales yet"
              description="Sales appear here as soon as you complete a transaction in the POS."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reference</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Profit</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {data.items.map((s) => (
                    <tr key={s.id} className="hover:bg-gray-50">
                      <td className="px-5 py-3 text-sm font-mono font-medium text-gray-900">
                        {s.reference}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-700">{s.customer_name}</td>
                      <td className="px-5 py-3 text-sm">
                        <Badge variant={STATUS_VARIANTS[s.status]}>{s.status}</Badge>
                      </td>
                      <td className="px-5 py-3 text-sm text-right font-medium">
                        {formatNaira(s.total)}
                      </td>
                      <td className={`px-5 py-3 text-sm text-right ${parseFloat(s.gross_profit) >= 0 ? "text-green-700" : "text-red-600"}`}>
                        {formatNaira(s.gross_profit)}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-500">
                        {formatDateTime(s.created_at)}
                      </td>
                      <td className="px-5 py-3 text-sm text-right">
                        <Link
                          to={`/sales/${s.id}`}
                          className="text-brand-600 hover:text-brand-800 font-medium"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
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