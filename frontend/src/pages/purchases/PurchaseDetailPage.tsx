// frontend/src/pages/purchases/PurchaseDetailPage.tsx
import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, CheckCircle, XCircle } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/Toast";
import {
  usePurchase,
  useReceivePurchase,
  useCancelPurchase,
} from "../../hooks/usePurchases";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Badge } from "../../components/Badge";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { formatNaira, formatDateTime } from "../../utils/format";

const STATUS_VARIANTS: Record<string, "success" | "warning" | "danger" | "neutral" | "info"> = {
  DRAFT: "neutral",
  ORDERED: "info",
  PARTIALLY_RECEIVED: "warning",
  RECEIVED: "success",
  CANCELLED: "danger",
};

export function PurchaseDetailPage() {
  const { id } = useParams();
  const purchaseId = id ? parseInt(id, 10) : null;
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "ADMINISTRATOR";

  const { data: p, isLoading } = usePurchase(purchaseId);
  const receiveMut = useReceivePurchase();
  const cancelMut = useCancelPurchase();

  const [receiveOpen, setReceiveOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  async function doReceive() {
    if (!p) return;
    try {
      await receiveMut.mutateAsync(p.id);
      toast("success", "Purchase received. Stock updated.");
      setReceiveOpen(false);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  async function doCancel() {
    if (!p) return;
    try {
      await cancelMut.mutateAsync(p.id);
      toast("success", "Purchase cancelled.");
      setCancelOpen(false);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  if (isLoading || !p) return <LoadingSpinner label="Loading purchase..." />;

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-center gap-3">
        <Link to="/purchases" className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900 font-mono">{p.reference}</h1>
            <Badge variant={STATUS_VARIANTS[p.status]}>{p.status}</Badge>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            {p.supplier_name} • {formatDateTime(p.created_at)}
          </p>
        </div>
        {isAdmin && p.status === "DRAFT" && (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setCancelOpen(true)}>
              <XCircle className="h-4 w-4" /> Cancel
            </Button>
            <Button onClick={() => setReceiveOpen(true)}>
              <CheckCircle className="h-4 w-4" /> Receive Goods
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardHeader title="Items" />
        <CardBody className="p-0">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Unit</th>
                <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Qty</th>
                <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Base Qty</th>
                <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Unit Cost</th>
                <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {p.items?.map((item) => (
                <tr key={item.id}>
                  <td className="px-5 py-3 text-sm text-gray-900">{item.product_name}</td>
                  <td className="px-5 py-3 text-sm text-gray-600">{item.unit_name}</td>
                  <td className="px-5 py-3 text-sm text-right">{item.quantity}</td>
                  <td className="px-5 py-3 text-sm text-right text-gray-500">
                    {item.base_quantity}
                  </td>
                  <td className="px-5 py-3 text-sm text-right">{formatNaira(item.unit_cost)}</td>
                  <td className="px-5 py-3 text-sm text-right font-medium">
                    {formatNaira(item.line_total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Summary" />
        <CardBody className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Total Cost</span>
            <span className="font-semibold">{formatNaira(p.total_cost)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Amount Paid</span>
            <span>{formatNaira(p.amount_paid)}</span>
          </div>
          <div className="flex justify-between border-t pt-2">
            <span className="text-gray-600">Balance Due</span>
            <span className={parseFloat(p.balance_due) > 0 ? "text-red-600 font-semibold" : ""}>
              {formatNaira(p.balance_due)}
            </span>
          </div>
          {p.received_at && (
            <div className="flex justify-between text-xs text-gray-500 pt-2">
              <span>Received at</span>
              <span>{formatDateTime(p.received_at)}</span>
            </div>
          )}
          {p.notes && (
            <div className="border-t pt-2">
              <div className="text-xs text-gray-500">Notes</div>
              <div>{p.notes}</div>
            </div>
          )}
        </CardBody>
      </Card>

      <ConfirmDialog
        open={receiveOpen}
        onClose={() => setReceiveOpen(false)}
        onConfirm={doReceive}
        title="Receive Purchase"
        message={`Mark ${p.reference} as RECEIVED? This will ADD STOCK to your inventory. This action cannot be undone.`}
        confirmLabel="Receive Goods"
        loading={receiveMut.isPending}
      />

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={doCancel}
        title="Cancel Purchase"
        message={`Cancel ${p.reference}? This cannot be undone.`}
        confirmLabel="Cancel Purchase"
        destructive
        loading={cancelMut.isPending}
      />
    </div>
  );
}