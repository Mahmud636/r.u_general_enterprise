// frontend/src/pages/sales/SaleDetailPage.tsx
import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Printer, RotateCcw } from "lucide-react";

import { useSale, useReverseSale } from "../../hooks/useSales";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/Toast";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Badge } from "../../components/Badge";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ReceiptContent } from "../../components/ReceiptContent";
import { formatNaira, formatDateTime } from "../../utils/format";

const STATUS_VARIANTS: Record<string, "success" | "warning" | "danger"> = {
  COMPLETED: "success",
  REVERSED: "danger",
  PARTIALLY_REFUNDED: "warning",
};

export function SaleDetailPage() {
  const { id } = useParams();
  const saleId = id ? parseInt(id, 10) : null;
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "ADMINISTRATOR";

  const { data: sale, isLoading } = useSale(saleId);
  const reverseMut = useReverseSale();
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function doReverse() {
    if (!sale) return;
    try {
      await reverseMut.mutateAsync(sale.id);
      toast("success", "Sale reversed. Stock restored.");
      setConfirmOpen(false);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  if (isLoading || !sale) return <LoadingSpinner label="Loading sale..." />;

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Link to="/sales" className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900 font-mono">
              {sale.reference}
            </h1>
            <Badge variant={STATUS_VARIANTS[sale.status]}>{sale.status}</Badge>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            {sale.customer_name} • {formatDateTime(sale.created_at)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print
          </Button>
          {isAdmin && sale.status === "COMPLETED" && (
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>
              <RotateCcw className="h-4 w-4" /> Reverse
            </Button>
          )}
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm print:shadow-none print:border-0">
        <ReceiptContent sale={sale} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:hidden">
        <Card>
          <CardHeader title="Cost & Profit (Internal)" />
          <CardBody className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Revenue</span>
              <span>{formatNaira(sale.total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Cost (COGS)</span>
              <span>{formatNaira(sale.total_cost)}</span>
            </div>
            <div className="flex justify-between text-green-700 font-semibold border-t pt-2">
              <span>Gross Profit</span>
              <span>{formatNaira(sale.gross_profit)}</span>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Item Profit Breakdown" />
          <CardBody className="p-0">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Cost</th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sale.items?.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-2">{item.product_name}</td>
                    <td className="px-4 py-2 text-right text-gray-600">{formatNaira(item.line_cost)}</td>
                    <td className="px-4 py-2 text-right text-green-700 font-medium">
                      {formatNaira(item.line_profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardBody>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={doReverse}
        title="Reverse Sale"
        message={`Reverse ${sale.reference}? This will restore stock and mark as REVERSED. Cannot be undone.`}
        confirmLabel="Reverse Sale"
        destructive
        loading={reverseMut.isPending}
      />
    </div>
  );
}