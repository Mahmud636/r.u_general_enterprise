// frontend/src/pages/purchases/PurchasesPage.tsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, ShoppingCart, Eye, CheckCircle, XCircle } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/Toast";
import {
  usePurchases,
  useReceivePurchase,
  useCancelPurchase,
} from "../../hooks/usePurchases";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Badge } from "../../components/Badge";
import { EmptyState } from "../../components/EmptyState";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { Pagination } from "../../components/Pagination";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Card, CardBody } from "../../components/Card";
import { formatNaira, formatDate, formatDateTime } from "../../utils/format";
import type { Purchase, PurchaseStatus } from "../../api/purchases";

const STATUS_VARIANTS: Record<PurchaseStatus, "success" | "warning" | "danger" | "neutral" | "info"> = {
  DRAFT: "neutral",
  ORDERED: "info",
  PARTIALLY_RECEIVED: "warning",
  RECEIVED: "success",
  CANCELLED: "danger",
};

export function PurchasesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "ADMINISTRATOR";

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  const [receiveTarget, setReceiveTarget] = useState<Purchase | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Purchase | null>(null);

  const params = {
    page,
    per_page: 20,
    q: search.trim() || undefined,
    status: statusFilter || undefined,
  };
  const { data, isLoading, isError, error } = usePurchases(params);
  const receiveMut = useReceivePurchase();
  const cancelMut = useCancelPurchase();

  async function confirmReceive() {
    if (!receiveTarget) return;
    try {
      await receiveMut.mutateAsync(receiveTarget.id);
      toast("success", `Purchase ${receiveTarget.reference} received. Stock updated.`);
      setReceiveTarget(null);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  async function confirmCancel() {
    if (!cancelTarget) return;
    try {
      await cancelMut.mutateAsync(cancelTarget.id);
      toast("success", "Purchase cancelled");
      setCancelTarget(null);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Purchases</h1>
          <p className="text-sm text-gray-500 mt-1">
            Record stock purchases from suppliers.
          </p>
        </div>
        {isAdmin && (
          <Link to="/purchases/new">
            <Button>
              <Plus className="h-4 w-4" /> New Purchase
            </Button>
          </Link>
        )}
      </div>

      <Card>
        <div className="px-5 py-3 border-b border-gray-200 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative md:col-span-2">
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
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
          >
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="ORDERED">Ordered</option>
            <option value="RECEIVED">Received</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <CardBody className="p-0">
          {isLoading ? (
            <LoadingSpinner />
          ) : isError ? (
            <div className="p-6 text-sm text-red-600">
              Failed to load purchases: {getErrorMessage(error)}
            </div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              icon={<ShoppingCart className="h-7 w-7" />}
              title="No purchases yet"
              description={
                search || statusFilter
                  ? "No purchases match your filters."
                  : "Create your first purchase to add stock to your inventory."
              }
              action={
                isAdmin && !search && !statusFilter ? (
                  <Link to="/purchases/new">
                    <Button>
                      <Plus className="h-4 w-4" /> New Purchase
                    </Button>
                  </Link>
                ) : null
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reference</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Supplier</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Balance</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Created</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {data.items.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50">
                      <td className="px-5 py-3 text-sm font-mono font-medium text-gray-900">
                        {p.reference}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-700">{p.supplier_name}</td>
                      <td className="px-5 py-3 text-sm">
                        <Badge variant={STATUS_VARIANTS[p.status]}>{p.status}</Badge>
                      </td>
                      <td className="px-5 py-3 text-sm text-right text-gray-800 font-medium">
                        {formatNaira(p.total_cost)}
                      </td>
                      <td className="px-5 py-3 text-sm text-right">
                        {parseFloat(p.balance_due) > 0 ? (
                          <span className="text-red-600 font-medium">
                            {formatNaira(p.balance_due)}
                          </span>
                        ) : (
                          <span className="text-gray-400">Paid</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-500">
                        {formatDateTime(p.created_at)}
                      </td>
                      <td className="px-5 py-3 text-sm text-right whitespace-nowrap space-x-2">
                        <Link
                          to={`/purchases/${p.id}`}
                          className="text-gray-500 hover:text-gray-800"
                          title="View"
                        >
                          <Eye className="h-4 w-4 inline" />
                        </Link>
                        {isAdmin && p.status === "DRAFT" && (
                          <>
                            <button
                              onClick={() => setReceiveTarget(p)}
                              className="text-green-600 hover:text-green-800"
                              title="Receive Goods"
                            >
                              <CheckCircle className="h-4 w-4 inline" />
                            </button>
                            <button
                              onClick={() => setCancelTarget(p)}
                              className="text-red-600 hover:text-red-800"
                              title="Cancel"
                            >
                              <XCircle className="h-4 w-4 inline" />
                            </button>
                          </>
                        )}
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

      <ConfirmDialog
        open={!!receiveTarget}
        onClose={() => setReceiveTarget(null)}
        onConfirm={confirmReceive}
        title="Receive Purchase"
        message={`Mark ${receiveTarget?.reference} as received? This will ADD STOCK to your inventory and update weighted-average costs. This action cannot be undone.`}
        confirmLabel="Receive Goods"
        loading={receiveMut.isPending}
      />

      <ConfirmDialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
        title="Cancel Purchase"
        message={`Cancel ${cancelTarget?.reference}? This action cannot be undone.`}
        confirmLabel="Cancel Purchase"
        destructive
        loading={cancelMut.isPending}
      />
    </div>
  );
}