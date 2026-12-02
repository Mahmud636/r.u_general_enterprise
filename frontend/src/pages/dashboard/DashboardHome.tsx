// frontend/src/pages/dashboard/DashboardHome.tsx
import { Link } from "react-router-dom";
import {
  TrendingUp, TrendingDown, Wallet, Package, AlertTriangle,
  Users, DollarSign, ShoppingCart, ArrowRight, Receipt,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useDashboard } from "../../hooks/useAnalytics";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { Badge } from "../../components/Badge";
import { formatNaira, formatDateTime } from "../../utils/format";
import { getErrorMessage } from "../../api/client";

export function DashboardHome() {
  const { user } = useAuth();
  const { data, isLoading, isError, error } = useDashboard();

  if (isLoading) return <LoadingSpinner label="Loading dashboard..." />;
  if (isError || !data) {
    return (
      <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">
        Failed to load dashboard: {getErrorMessage(error)}
      </div>
    );
  }

  const { today, this_month, inventory, customers, alerts, recent_sales, best_sellers_this_month } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome back, {user?.full_name?.split(" ")[0] || user?.username}
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Here's what's happening in your shop today.
        </p>
      </div>

      {/* Alerts row */}
      {(alerts.low_stock_count > 0 || alerts.out_of_stock_count > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {alerts.out_of_stock_count > 0 && (
            <Link to="/stock?status=out">
              <div className="rounded-lg border-l-4 border-red-500 bg-red-50 px-4 py-3 flex items-center justify-between hover:bg-red-100 transition">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                  <div>
                    <p className="text-sm font-semibold text-red-900">
                      {alerts.out_of_stock_count} product{alerts.out_of_stock_count > 1 ? "s" : ""} out of stock
                    </p>
                    <p className="text-xs text-red-700">Click to view and restock</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-red-600" />
              </div>
            </Link>
          )}
          {alerts.low_stock_count > 0 && (
            <Link to="/stock?status=low">
              <div className="rounded-lg border-l-4 border-yellow-500 bg-yellow-50 px-4 py-3 flex items-center justify-between hover:bg-yellow-100 transition">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-yellow-600" />
                  <div>
                    <p className="text-sm font-semibold text-yellow-900">
                      {alerts.low_stock_count} product{alerts.low_stock_count > 1 ? "s" : ""} running low
                    </p>
                    <p className="text-xs text-yellow-700">Consider restocking soon</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-yellow-600" />
              </div>
            </Link>
          )}
        </div>
      )}

      {/* Today's overview — 4 cards */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Today</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardBody className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Today's Sales</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{formatNaira(today.sales_revenue)}</p>
                <p className="text-xs text-gray-400 mt-1">{today.sales_count} transaction{today.sales_count !== 1 ? "s" : ""}</p>
              </div>
              <div className="rounded-lg bg-brand-50 p-2">
                <ShoppingCart className="h-5 w-5 text-brand-600" />
              </div>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Today's Profit</p>
                <p className="text-2xl font-bold text-green-700 mt-1">{formatNaira(today.gross_profit)}</p>
                <p className="text-xs text-gray-400 mt-1">Gross profit</p>
              </div>
              <div className="rounded-lg bg-green-50 p-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Inventory Value</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{formatNaira(inventory.cost_value)}</p>
                <p className="text-xs text-gray-400 mt-1">at cost</p>
              </div>
              <div className="rounded-lg bg-blue-50 p-2">
                <Package className="h-5 w-5 text-blue-600" />
              </div>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Customer Debt</p>
                <p className="text-2xl font-bold text-red-700 mt-1">{formatNaira(customers.total_debt)}</p>
                <p className="text-xs text-gray-400 mt-1">outstanding</p>
              </div>
              <div className="rounded-lg bg-red-50 p-2">
                <Users className="h-5 w-5 text-red-600" />
              </div>
            </CardBody>
          </Card>
        </div>
      </div>

      {/* This month — 4 cards */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">This Month</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardBody>
              <p className="text-xs font-medium text-gray-500 uppercase">Revenue</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{formatNaira(this_month.sales_revenue)}</p>
              <p className="text-xs text-gray-400 mt-1">{this_month.sales_count} sales</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="text-xs font-medium text-gray-500 uppercase">Gross Profit</p>
              <p className="text-2xl font-bold text-green-700 mt-1">{formatNaira(this_month.gross_profit)}</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="text-xs font-medium text-gray-500 uppercase">Expenses</p>
              <p className="text-2xl font-bold text-orange-700 mt-1">{formatNaira(this_month.expenses)}</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="text-xs font-medium text-gray-500 uppercase">Net Profit</p>
              <p className={`text-2xl font-bold mt-1 ${parseFloat(this_month.net_profit) >= 0 ? "text-brand-700" : "text-red-700"}`}>
                {formatNaira(this_month.net_profit)}
              </p>
              <p className="text-xs text-gray-400 mt-1">Gross − Expenses</p>
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Two-column: Recent Sales + Best Sellers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader
            title="Recent Sales"
            action={<Link to="/sales" className="text-sm text-brand-600 hover:text-brand-800 font-medium">View all →</Link>}
          />
          <CardBody className="p-0">
            {recent_sales.length === 0 ? (
              <div className="p-6 text-sm text-gray-500 text-center">No sales yet.</div>
            ) : (
              <div className="divide-y divide-gray-100">
                {recent_sales.map((s) => (
                  <Link
                    key={s.id}
                    to={`/sales/${s.id}`}
                    className="block px-5 py-3 hover:bg-gray-50 transition"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-mono font-medium text-gray-900">{s.reference}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {s.customer_name} • {formatDateTime(s.created_at)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-gray-900">{formatNaira(s.total)}</p>
                        <Badge variant={s.status === "COMPLETED" ? "success" : "danger"}>
                          {s.status}
                        </Badge>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Best Sellers"
            subtitle="This month"
          />
          <CardBody className="p-0">
            {best_sellers_this_month.length === 0 ? (
              <div className="p-6 text-sm text-gray-500 text-center">No sales this month yet.</div>
            ) : (
              <div className="divide-y divide-gray-100">
                {best_sellers_this_month.map((b, i) => (
                  <div key={i} className="flex items-center gap-3 px-5 py-3">
                    <div className="h-8 w-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-sm">
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{b.product_name}</p>
                      <p className="text-xs text-gray-500">{b.quantity} units sold</p>
                    </div>
                    <p className="text-sm font-semibold text-gray-900">{formatNaira(b.revenue)}</p>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader title="Quick Actions" />
        <CardBody>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Link to="/pos" className="flex flex-col items-center justify-center gap-2 rounded-lg border border-gray-200 p-4 hover:border-brand-400 hover:bg-brand-50 transition">
              <ShoppingCart className="h-6 w-6 text-brand-600" />
              <span className="text-sm font-medium text-gray-800">New Sale</span>
            </Link>
            <Link to="/purchases/new" className="flex flex-col items-center justify-center gap-2 rounded-lg border border-gray-200 p-4 hover:border-brand-400 hover:bg-brand-50 transition">
              <Package className="h-6 w-6 text-brand-600" />
              <span className="text-sm font-medium text-gray-800">New Purchase</span>
            </Link>
            <Link to="/expenses" className="flex flex-col items-center justify-center gap-2 rounded-lg border border-gray-200 p-4 hover:border-brand-400 hover:bg-brand-50 transition">
              <Wallet className="h-6 w-6 text-brand-600" />
              <span className="text-sm font-medium text-gray-800">New Expense</span>
            </Link>
            <Link to="/reports" className="flex flex-col items-center justify-center gap-2 rounded-lg border border-gray-200 p-4 hover:border-brand-400 hover:bg-brand-50 transition">
              <TrendingUp className="h-6 w-6 text-brand-600" />
              <span className="text-sm font-medium text-gray-800">Reports</span>
            </Link>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}