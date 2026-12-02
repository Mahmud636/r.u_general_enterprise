// frontend/src/pages/reports/StockValuationPage.tsx
import { Link } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { useStockValuation } from "../../hooks/useAnalytics";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { Badge } from "../../components/Badge";
import { PrintHeader } from "../../components/PrintHeader";
import { formatNaira, formatQty } from "../../utils/format";

export function StockValuationPage() {
  const { data, isLoading, isError, error } = useStockValuation();

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 print:hidden">
        <Link to="/reports" className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Stock Valuation</h1>
          <p className="text-sm text-gray-500 mt-0.5">Current inventory worth</p>
        </div>
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Print
        </Button>
      </div>

      {isLoading ? (
        <LoadingSpinner />
      ) : isError || !data ? (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          Failed to load: {getErrorMessage(error)}
        </div>
      ) : (
        <div className="print-area space-y-4">
          <PrintHeader title="Stock Valuation Report" />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardBody>
                <p className="text-xs font-medium text-gray-500 uppercase">Value at Cost</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{formatNaira(data.total_cost_value)}</p>
                <p className="text-xs text-gray-400 mt-1">What you paid</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <p className="text-xs font-medium text-gray-500 uppercase">Value at Retail</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{formatNaira(data.total_retail_value)}</p>
                <p className="text-xs text-gray-400 mt-1">If sold at current prices</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <p className="text-xs font-medium text-gray-500 uppercase">Potential Margin</p>
                <p className="text-2xl font-bold text-green-700 mt-1">{formatNaira(data.potential_margin)}</p>
                <p className="text-xs text-gray-400 mt-1">If everything sells</p>
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader title="Per-Product Valuation" subtitle={`${data.items.length} products`} />
            <CardBody className="p-0">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Stock</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Avg Cost</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Selling</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Cost Value</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Retail Value</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {data.items.map((p) => (
                    <tr key={p.product_id} className="hover:bg-gray-50">
                      <td className="px-5 py-3 text-sm font-medium text-gray-900">{p.name}</td>
                      <td className="px-5 py-3 text-sm text-right">
                        {formatQty(p.current_stock)} {p.base_unit}
                      </td>
                      <td className="px-5 py-3 text-sm text-right text-gray-600">{formatNaira(p.average_cost)}</td>
                      <td className="px-5 py-3 text-sm text-right text-gray-600">{formatNaira(p.selling_price)}</td>
                      <td className="px-5 py-3 text-sm text-right">{formatNaira(p.cost_value)}</td>
                      <td className="px-5 py-3 text-sm text-right font-semibold">{formatNaira(p.retail_value)}</td>
                      <td className="px-5 py-3 text-sm">
                        {parseFloat(p.current_stock) <= 0 ? (
                          <Badge variant="danger">Out</Badge>
                        ) : p.is_low_stock ? (
                          <Badge variant="warning">Low</Badge>
                        ) : (
                          <Badge variant="success">OK</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}