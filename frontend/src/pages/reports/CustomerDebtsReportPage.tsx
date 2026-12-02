// frontend/src/pages/reports/CustomerDebtsReportPage.tsx
import { Link } from "react-router-dom";
import { ArrowLeft, Printer, Users } from "lucide-react";
import { useCustomerDebts } from "../../hooks/useAnalytics";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { EmptyState } from "../../components/EmptyState";
import { PrintHeader } from "../../components/PrintHeader";
import { formatNaira } from "../../utils/format";

export function CustomerDebtsReportPage() {
  const { data, isLoading, isError, error } = useCustomerDebts();

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 print:hidden">
        <Link to="/reports" className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Customer Debts</h1>
          <p className="text-sm text-gray-500 mt-0.5">Outstanding balances</p>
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
          <PrintHeader title="Customer Debts Report" />

          <Card>
            <CardBody>
              <p className="text-xs font-medium text-gray-500 uppercase">Total Outstanding</p>
              <p className="text-3xl font-bold text-red-700 mt-1">{formatNaira(data.total_outstanding)}</p>
              <p className="text-xs text-gray-400 mt-1">
                {data.customer_count} customer{data.customer_count !== 1 ? "s" : ""} owe you money
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Customers with Debt" />
            <CardBody className="p-0">
              {data.customers.length === 0 ? (
                <EmptyState
                  icon={<Users className="h-7 w-7" />}
                  title="No outstanding debts"
                  description="All your customers have paid up."
                />
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Phone</th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Credit Limit</th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Owed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {data.customers.map((c: any) => (
                      <tr key={c.id} className="hover:bg-gray-50">
                        <td className="px-5 py-3 text-sm font-medium text-gray-900">{c.name}</td>
                        <td className="px-5 py-3 text-sm text-gray-600">{c.phone || "—"}</td>
                        <td className="px-5 py-3 text-sm text-right">{formatNaira(c.credit_limit)}</td>
                        <td className="px-5 py-3 text-sm text-right font-semibold text-red-700">
                          {formatNaira(c.outstanding_balance)}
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