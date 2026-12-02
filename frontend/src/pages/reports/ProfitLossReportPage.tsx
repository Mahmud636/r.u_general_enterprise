// frontend/src/pages/reports/ProfitLossReportPage.tsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";

import { useProfitLoss } from "../../hooks/useAnalytics";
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

export function ProfitLossReportPage() {
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(today());
  const { data, isLoading, isError, error } = useProfitLoss(from, to);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 print:hidden">
        <Link to="/reports" className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Profit & Loss Statement</h1>
          <p className="text-sm text-gray-500 mt-0.5">R.U General Enterprise</p>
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
            title="Profit & Loss Statement"
            period={`${data.period.from} to ${data.period.to}`}
          />

          <Card>
            <CardHeader title="Income Statement" />
            <CardBody className="space-y-3">
              <div className="flex items-center justify-between text-base">
                <span className="font-medium text-gray-900">Revenue</span>
                <span className="font-semibold text-gray-900">{formatNaira(data.revenue)}</span>
              </div>
              <div className="flex items-center justify-between text-base pl-4">
                <span className="text-gray-600">− Cost of Goods Sold</span>
                <span className="text-red-700">({formatNaira(data.cost_of_goods_sold)})</span>
              </div>
              <div className="flex items-center justify-between text-lg font-bold border-t pt-3">
                <span className="text-gray-900">Gross Profit</span>
                <span className="text-green-700">{formatNaira(data.gross_profit)}</span>
              </div>
              <div className="flex items-center justify-between text-base pl-4 mt-3">
                <span className="text-gray-600">− Operating Expenses</span>
                <span className="text-orange-700">({formatNaira(data.operating_expenses)})</span>
              </div>
              <div className={`flex items-center justify-between text-xl font-bold border-t pt-3 ${parseFloat(data.net_profit) >= 0 ? "text-brand-700" : "text-red-700"}`}>
                <span>Net Profit</span>
                <span>{formatNaira(data.net_profit)}</span>
              </div>
            </CardBody>
          </Card>

          {data.expense_breakdown.length > 0 && (
            <Card>
              <CardHeader title="Expense Breakdown" />
              <CardBody className="space-y-2">
                {data.expense_breakdown.map((e, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <span className="text-gray-700">{e.category}</span>
                    <span className="font-medium">{formatNaira(e.amount)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between text-sm font-bold border-t pt-2 mt-2">
                  <span>Total Expenses</span>
                  <span className="text-orange-700">{formatNaira(data.operating_expenses)}</span>
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}