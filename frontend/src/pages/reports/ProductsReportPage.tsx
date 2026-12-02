// frontend/src/pages/reports/ProductsReportPage.tsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { useProductsReport } from "../../hooks/useAnalytics";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { Input } from "../../components/Input";
import { PrintHeader } from "../../components/PrintHeader";
import { formatNaira, formatQty } from "../../utils/format";

function firstOfMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function ProductsReportPage() {
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(today());
  const { data, isLoading, isError, error } = useProductsReport(from, to);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 print:hidden">
        <Link to="/reports" className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Product Performance</h1>
          <p className="text-sm text-gray-500 mt-0.5">Revenue and profit per product</p>
        </div>
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Print
        </Button>
      </div>

      <Card className="print:hidden">
        <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </CardBody>
      </Card>

      {isLoading ? (
        <LoadingSpinner />
      ) : isError || !data ? (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          Failed to load: {getErrorMessage(error)}
        </div>
      ) : (
        <div className="print-area space-y-4">
          <PrintHeader
            title="Product Performance Report"
            period={`${data.period.from} to ${data.period.to}`}
          />

          <Card>
            <CardHeader
              title="Products Sold"
              subtitle={`${data.period.from} to ${data.period.to} • ${data.products.length} products`}
            />
            <CardBody className="p-0">
              {data.products.length === 0 ? (
                <div className="p-6 text-sm text-gray-500 text-center">No sales in this period.</div>
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Qty Sold</th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Revenue</th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Cost</th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Gross Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {data.products.map((p) => (
                      <tr key={p.product_id} className="hover:bg-gray-50">
                        <td className="px-5 py-3 text-sm font-medium text-gray-900">{p.name}</td>
                        <td className="px-5 py-3 text-sm text-right">
                          {formatQty(p.quantity_sold)} {p.base_unit}
                        </td>
                        <td className="px-5 py-3 text-sm text-right">{formatNaira(p.revenue)}</td>
                        <td className="px-5 py-3 text-sm text-right text-gray-600">{formatNaira(p.cost)}</td>
                        <td className="px-5 py-3 text-sm text-right font-semibold text-green-700">
                          {formatNaira(p.gross_profit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}