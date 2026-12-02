// frontend/src/pages/reports/ReportsPage.tsx
import { Link } from "react-router-dom";
import {
  TrendingUp, ShoppingCart, Package, Warehouse, Users, Truck,
  DollarSign, BarChart3, ArrowRight,
} from "lucide-react";

const reports = [
  {
    to: "/reports/profit-loss",
    title: "Profit & Loss",
    description: "Revenue − Cost of Goods − Expenses = Net Profit",
    icon: DollarSign,
    color: "bg-green-50 text-green-600",
  },
  {
    to: "/reports/sales",
    title: "Sales Report",
    description: "Daily, weekly, and monthly revenue breakdown",
    icon: ShoppingCart,
    color: "bg-blue-50 text-blue-600",
  },
  {
    to: "/reports/products",
    title: "Product Performance",
    description: "Per-product revenue, cost, and profit",
    icon: Package,
    color: "bg-purple-50 text-purple-600",
  },
  {
    to: "/reports/best-sellers",
    title: "Best Sellers",
    description: "Top-selling products by quantity and revenue",
    icon: TrendingUp,
    color: "bg-brand-50 text-brand-600",
  },
  {
    to: "/reports/stock-valuation",
    title: "Stock Valuation",
    description: "Current inventory value at cost and retail",
    icon: Warehouse,
    color: "bg-orange-50 text-orange-600",
  },
  {
    to: "/reports/customer-debts",
    title: "Customer Debts",
    description: "Who owes you money and how much",
    icon: Users,
    color: "bg-red-50 text-red-600",
  },
  {
    to: "/reports/supplier-balances",
    title: "Supplier Balances",
    description: "What you owe each supplier",
    icon: Truck,
    color: "bg-yellow-50 text-yellow-600",
  },
  {
    to: "/reports/expenses",
    title: "Expense Report",
    description: "Spending by category and date",
    icon: BarChart3,
    color: "bg-pink-50 text-pink-600",
  },
];

export function ReportsPage() {
  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
        <p className="text-sm text-gray-500 mt-1">
          Business intelligence for your shop.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map((r) => (
          <Link
            key={r.to}
            to={r.to}
            className="rounded-xl bg-white border border-gray-200 p-5 hover:border-brand-400 hover:shadow-md transition group"
          >
            <div className="flex items-start justify-between mb-3">
              <div className={`rounded-lg p-2 ${r.color}`}>
                <r.icon className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-gray-300 group-hover:text-brand-500 transition" />
            </div>
            <h3 className="text-base font-semibold text-gray-900">{r.title}</h3>
            <p className="text-sm text-gray-500 mt-1">{r.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}