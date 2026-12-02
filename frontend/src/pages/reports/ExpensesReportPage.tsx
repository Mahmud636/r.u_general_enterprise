// frontend/src/pages/reports/ExpensesReportPage.tsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { useExpenses } from "../../hooks/useExpenses";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { Input } from "../../components/Input";
import { PrintHeader } from "../../components/PrintHeader";
import { formatNaira, formatDate } from "../../utils/format";

function firstOfMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function ExpensesReportPage() {
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(today());

  const { data, isLoading, isError, error } = useExpenses({
    page: 1,
    per_page: 200,
    date_from: from,
    date_to: to,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 print:hidden">
        <Link to="/reports" className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Expense Report</h1>
          <p className="text-sm text-gray-500 mt-0.5">Spending by date</p>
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
          <PrintHeader title="Expense Report" period={`${from} to ${to}`} />

          <Card>
            <CardBody>
              <p className="text-xs font-medium text-gray-500 uppercase">Total Expenses</p>
              <p className="text-3xl font-bold text-orange-700 mt-1">{formatNaira(data.total_amount)}</p>
              <p className="text-xs text-gray-400 mt-1">
                {data.items.length} expense{data.items.length !== 1 ? "s" : ""}
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Expenses" subtitle={`${from} to ${to}`} />
            <CardBody className="p-0">
              {data.items.length === 0 ? (
                <div className="p-6 text-sm text-gray-500 text-center">No expenses in this period.</div>
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Method</th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {data.items.map((e) => (
                      <tr key={e.id} className="hover:bg-gray-50">
                        <td className="px-5 py-3 text-sm">{formatDate(e.expense_date)}</td>
                        <td className="px-5 py-3 text-sm">{e.category_name}</td>
                        <td className="px-5 py-3 text-sm text-gray-900">{e.description}</td>
                        <td className="px-5 py-3 text-sm text-gray-600">{e.payment_method}</td>
                        <td className="px-5 py-3 text-sm text-right font-semibold text-orange-700">
                          {formatNaira(e.amount)}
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