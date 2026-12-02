// frontend/src/hooks/useAnalytics.ts
import { useQuery } from "@tanstack/react-query";
import {
  getDashboard,
  getSalesReport,
  getProfitLoss,
  getProductsReport,
  getBestSellers,
  getStockValuation,
  getCustomerDebts,
  getSupplierBalances,
} from "../api/analytics";

export function useDashboard() {
  return useQuery({
    queryKey: ["analytics", "dashboard"],
    queryFn: getDashboard,
    refetchInterval: 60_000, // refresh every minute
  });
}

export function useSalesReport(dateFrom?: string, dateTo?: string) {
  return useQuery({
    queryKey: ["analytics", "sales-report", dateFrom, dateTo],
    queryFn: () => getSalesReport(dateFrom, dateTo),
  });
}

export function useProfitLoss(dateFrom?: string, dateTo?: string) {
  return useQuery({
    queryKey: ["analytics", "profit-loss", dateFrom, dateTo],
    queryFn: () => getProfitLoss(dateFrom, dateTo),
  });
}

export function useProductsReport(dateFrom?: string, dateTo?: string) {
  return useQuery({
    queryKey: ["analytics", "products-report", dateFrom, dateTo],
    queryFn: () => getProductsReport(dateFrom, dateTo),
  });
}

export function useBestSellers(dateFrom?: string, dateTo?: string, limit = 10) {
  return useQuery({
    queryKey: ["analytics", "best-sellers", dateFrom, dateTo, limit],
    queryFn: () => getBestSellers(dateFrom, dateTo, limit),
  });
}

export function useStockValuation() {
  return useQuery({
    queryKey: ["analytics", "stock-valuation"],
    queryFn: getStockValuation,
  });
}

export function useCustomerDebts() {
  return useQuery({
    queryKey: ["analytics", "customer-debts"],
    queryFn: getCustomerDebts,
  });
}

export function useSupplierBalances() {
  return useQuery({
    queryKey: ["analytics", "supplier-balances"],
    queryFn: getSupplierBalances,
  });
}