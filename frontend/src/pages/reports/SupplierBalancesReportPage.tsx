// frontend/src/pages/reports/SupplierBalancesReportPage.tsx
import { Link } from "react-router-dom";
import { ArrowLeft, Printer, Truck } from "lucide-react";
import { useSupplierBalances } from "../../hooks/useAnalytics";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { EmptyState } from "../../components/EmptyState";
import { PrintHeader } from "../../components/PrintHeader";
import { formatNaira } from "../../utils/format";

export function SupplierBalancesReportPage() {
  const { data, isLoading, isError, error } = useSupplierBalances();

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 print:hidden">
        <Link to="/reports" className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Supplier Balances</h1>
          <p className="text-sm text-gray-500 mt-0.5">What you owe each supplier</p>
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
          <PrintHeader title="Supplier Balances Report" />

          <Card>
            <CardBody>
              <p className="text-xs font-medium text-gray-500 uppercase">Total Owed</p>
              <p className="text-3xl font-bold text-orange-700 mt-1">{formatNaira(data.total_owed)}</p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Suppliers with Balance" />
            <CardBody className="p-0">
              {data.suppliers.length === 0 ? (
                <EmptyState
                  icon={<Truck className="h-7 w-7" />}
                  title="No outstanding balances"
                  description="You're fully paid up with all suppliers."
                />
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Supplier</th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Phone</th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {data.suppliers.map((s: any) => (
                      <tr key={s.id} className="hover:bg-gray-50">
                        <td className="px-5 py-3 text-sm font-medium text-gray-900">{s.name}</td>
                        <td className="px-5 py-3 text-sm text-gray-600">{s.phone || "—"}</td>
                        <td className="px-5 py-3 text-sm text-right font-semibold text-orange-700">
                          {formatNaira(s.balance)}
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