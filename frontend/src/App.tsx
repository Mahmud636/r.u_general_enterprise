// frontend/src/App.tsx
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./components/Toast";
import { ProtectedRoute } from "./routes/ProtectedRoute";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { LoginPage } from "./pages/auth/LoginPage";
import { DashboardHome } from "./pages/dashboard/DashboardHome";
import { ProfilePage } from "./pages/profile/ProfilePage";
import { CategoriesPage } from "./pages/categories/CategoriesPage";
import { ProductsPage } from "./pages/products/ProductsPage";
import { ProductFormPage } from "./pages/products/ProductFormPage";
import { SuppliersPage } from "./pages/suppliers/SuppliersPage";
import { PurchasesPage } from "./pages/purchases/PurchasesPage";
import { NewPurchasePage } from "./pages/purchases/NewPurchasePage";
import { PurchaseDetailPage } from "./pages/purchases/PurchaseDetailPage";
import { StockOverviewPage } from "./pages/stock/StockOverviewPage";
import { StockMovementsPage } from "./pages/stock/StockMovementsPage";
import { POSPage } from "./pages/pos/POSPage";
import { CustomersPage } from "./pages/customers/CustomersPage";
import { SalesHistoryPage } from "./pages/sales/SalesHistoryPage";
import { SaleDetailPage } from "./pages/sales/SaleDetailPage";
import { ExpensesPage } from "./pages/expenses/ExpensesPage";
import { ExpenseCategoriesPage } from "./pages/expenses/ExpenseCategoriesPage";
import { ReportsPage } from "./pages/reports/ReportsPage";
import { ProfitLossReportPage } from "./pages/reports/ProfitLossReportPage";
import { SalesReportPage } from "./pages/reports/SalesReportPage";
import { StockValuationPage } from "./pages/reports/StockValuationPage";
import { BestSellersReportPage } from "./pages/reports/BestSellersReportPage";
import { ProductsReportPage } from "./pages/reports/ProductsReportPage";
import { CustomerDebtsReportPage } from "./pages/reports/CustomerDebtsReportPage";
import { SupplierBalancesReportPage } from "./pages/reports/SupplierBalancesReportPage";
import { ExpensesReportPage } from "./pages/reports/ExpensesReportPage";
import { SettingsPage } from "./pages/settings/SettingsPage";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                element={
                  <ProtectedRoute>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/dashboard" element={<DashboardHome />} />
                <Route path="/pos" element={<POSPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/categories" element={<CategoriesPage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/products/new" element={<ProductFormPage />} />
                <Route path="/products/:id/edit" element={<ProductFormPage />} />
                <Route path="/suppliers" element={<SuppliersPage />} />
                <Route path="/purchases" element={<PurchasesPage />} />
                <Route path="/purchases/new" element={<NewPurchasePage />} />
                <Route path="/purchases/:id" element={<PurchaseDetailPage />} />
                <Route path="/stock" element={<StockOverviewPage />} />
                <Route path="/stock/movements" element={<StockMovementsPage />} />
                <Route path="/customers" element={<CustomersPage />} />
                <Route path="/sales" element={<SalesHistoryPage />} />
                <Route path="/sales/:id" element={<SaleDetailPage />} />
                <Route path="/expenses" element={<ExpensesPage />} />
                <Route path="/expense-categories" element={<ExpenseCategoriesPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/reports/profit-loss" element={<ProfitLossReportPage />} />
                <Route path="/reports/sales" element={<SalesReportPage />} />
                <Route path="/reports/stock-valuation" element={<StockValuationPage />} />
                <Route path="/reports/best-sellers" element={<BestSellersReportPage />} />
                <Route path="/reports/products" element={<ProductsReportPage />} />
                <Route path="/reports/customer-debts" element={<CustomerDebtsReportPage />} />
                <Route path="/reports/supplier-balances" element={<SupplierBalancesReportPage />} />
                <Route path="/reports/expenses" element={<ExpensesReportPage />} />
                <Route path="/settings" element={<SettingsPage />} />
            </Route>
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}