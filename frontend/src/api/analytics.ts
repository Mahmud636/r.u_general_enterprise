// frontend/src/api/analytics.ts
import { api } from "./client";
import type { Sale } from "./sales";

export interface DashboardData {
  today: {
    sales_revenue: string;
    gross_profit: string;
    sales_count: number;
  };
  this_month: {
    sales_revenue: string;
    gross_profit: string;
    sales_count: number;
    expenses: string;
    net_profit: string;
  };
  inventory: {
    cost_value: string;
    retail_value: string;
    potential_margin: string;
  };
  customers: {
    total_debt: string;
  };
  alerts: {
    low_stock_count: number;
    out_of_stock_count: number;
  };
  recent_sales: Sale[];
  best_sellers_this_month: Array<{
    product_name: string;
    revenue: string;
    quantity: string;
  }>;
}

export async function getDashboard(): Promise<DashboardData> {
  const res = await api.get<{ success: true; data: DashboardData }>("/api/analytics/dashboard");
  return res.data.data;
}

// --- Report types ---

export interface SalesReportData {
  period: { from: string; to: string };
  total_revenue: string;
  total_cost: string;
  gross_profit: string;
  total_expenses: string;
  net_profit: string;
  sales_count: number;
  daily_breakdown: Array<{
    date: string;
    revenue: string;
    cost: string;
    profit: string;
    sales_count: number;
  }>;
}

export interface ProfitLossData {
  period: { from: string; to: string };
  revenue: string;
  cost_of_goods_sold: string;
  gross_profit: string;
  operating_expenses: string;
  net_profit: string;
  expense_breakdown: Array<{ category: string; amount: string }>;
}

export interface ProductsReportData {
  period: { from: string; to: string };
  products: Array<{
    product_id: number;
    name: string;
    base_unit: string;
    quantity_sold: string;
    revenue: string;
    cost: string;
    gross_profit: string;
  }>;
}

export interface BestSellersData {
  period: { from: string; to: string };
  best_sellers: Array<{
    product_id: number;
    name: string;
    quantity: string;
    revenue: string;
  }>;
}

export interface StockValuationData {
  total_cost_value: string;
  total_retail_value: string;
  potential_margin: string;
  items: Array<{
    product_id: number;
    name: string;
    base_unit: string;
    current_stock: string;
    average_cost: string;
    selling_price: string;
    cost_value: string;
    retail_value: string;
    is_low_stock: boolean;
  }>;
}

export interface CustomerDebtsData {
  total_outstanding: string;
  customer_count: number;
  customers: Array<any>;
}

export interface SupplierBalancesData {
  total_owed: string;
  suppliers: Array<{
    supplier_id: number;
    name: string;
    owed: string;
    purchase_count: number;
  }>;
}

// --- Report API functions ---

function _rangeParams(dateFrom?: string, dateTo?: string) {
  const params: Record<string, string> = {};
  if (dateFrom) params.date_from = dateFrom;
  if (dateTo) params.date_to = dateTo;
  return params;
}

export async function getSalesReport(dateFrom?: string, dateTo?: string): Promise<SalesReportData> {
  const res = await api.get<{ success: true; data: SalesReportData }>(
    "/api/analytics/sales",
    { params: _rangeParams(dateFrom, dateTo) }
  );
  return res.data.data;
}

export async function getProfitLoss(dateFrom?: string, dateTo?: string): Promise<ProfitLossData> {
  const res = await api.get<{ success: true; data: ProfitLossData }>(
    "/api/analytics/profit-loss",
    { params: _rangeParams(dateFrom, dateTo) }
  );
  return res.data.data;
}

export async function getProductsReport(dateFrom?: string, dateTo?: string): Promise<ProductsReportData> {
  const res = await api.get<{ success: true; data: ProductsReportData }>(
    "/api/analytics/products",
    { params: _rangeParams(dateFrom, dateTo) }
  );
  return res.data.data;
}

export async function getBestSellers(
  dateFrom?: string,
  dateTo?: string,
  limit = 10
): Promise<BestSellersData> {
  const res = await api.get<{ success: true; data: BestSellersData }>(
    "/api/analytics/best-sellers",
    { params: { ..._rangeParams(dateFrom, dateTo), limit } }
  );
  return res.data.data;
}

export async function getStockValuation(): Promise<StockValuationData> {
  const res = await api.get<{ success: true; data: StockValuationData }>(
    "/api/analytics/stock-valuation"
  );
  return res.data.data;
}

export async function getCustomerDebts(): Promise<CustomerDebtsData> {
  const res = await api.get<{ success: true; data: CustomerDebtsData }>(
    "/api/analytics/customer-debts"
  );
  return res.data.data;
}

export async function getSupplierBalances(): Promise<SupplierBalancesData> {
  const res = await api.get<{ success: true; data: SupplierBalancesData }>(
    "/api/analytics/supplier-balances"
  );
  return res.data.data;
}