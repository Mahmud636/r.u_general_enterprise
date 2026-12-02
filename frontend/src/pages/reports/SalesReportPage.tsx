// frontend/src/pages/reports/SalesReportPage.tsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";

import { useSalesReport } from "../../hooks/useAnalytics";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { Input } from "../../components/Input";
import { PrintHeader } from "../../components/PrintHeader";
import { formatNaira } from "../../utils/format";

function firstOfMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function SalesReportPage() {
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(today());
  const { data, isLoading, isError, error } = useSalesReport(from, to);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 print:hidden">
        <Link to="/reports" className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Sales Report</h1>
          <p className="text-sm text-gray-500 mt-0.5">Revenue and profit breakdown</p>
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
            title="Sales Report"
            period={`${data.period.from} to ${data.period.to}`}
          />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card>
              <CardBody>
                <p className="text-xs font-medium text-gray-500 uppercase">Revenue</p>
                <p className="text-xl font-bold text-gray-900 mt-1">{formatNaira(data.total_revenue)}</p>
                <p className="text-xs text-gray-400 mt-1">{data.sales_count} sales</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <p className="text-xs font-medium text-gray-500 uppercase">COGS</p>
                <p className="text-xl font-bold text-gray-700 mt-1">{formatNaira(data.total_cost)}</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <p className="text-xs font-medium text-gray-500 uppercase">Gross Profit</p>
                <p className="text-xl font-bold text-green-700 mt-1">{formatNaira(data.gross_profit)}</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <p className="text-xs font-medium text-gray-500 uppercase">Net Profit</p>
                <p className={`text-xl font-bold mt-1 ${parseFloat(data.net_profit) >= 0 ? "text-brand-700" : "text-red-700"}`}>
                  {formatNaira(data.net_profit)}
                </p>
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader title="Daily Breakdown" subtitle={`${data.period.from} to ${data.period.to}`} />
            <CardBody className="p-0">
              {data.daily_breakdown.length === 0 ? (
                <div className="p-6 text-sm text-gray-500 text-center">No sales in this period.</div>
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Sales</th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Revenue</th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Cost</th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {data.daily_breakdown.map((d) => (
                      <tr key={d.date} className="hover:bg-gray-50">
                        <td className="px-5 py-3 text-sm">{d.date}</td>
                        <td className="px-5 py-3 text-sm text-right">{d.sales_count}</td>
                        <td className="px-5 py-3 text-sm text-right">{formatNaira(d.revenue)}</td>
                        <td className="px-5 py-3 text-sm text-right">{formatNaira(d.cost)}</td>
                        <td className="px-5 py-3 text-sm text-right font-semibold text-green-700">{formatNaira(d.profit)}</td>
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