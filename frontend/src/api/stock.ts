// frontend/src/api/stock.ts
import { api } from "./client";

export type MovementType =
  | "PURCHASE_IN"
  | "SALE_OUT"
  | "CUSTOMER_RETURN_IN"
  | "DAMAGE_OUT"
  | "EXPIRY_OUT"
  | "ADJUSTMENT_IN"
  | "ADJUSTMENT_OUT"
  | "PURCHASE_RETURN_OUT";

export interface Movement {
  id: number;
  product_id: number;
  product_name: string | null;
  movement_type: MovementType;
  quantity_change: string;
  stock_after: string;
  unit_cost: string | null;
  reference_type: string | null;
  reference_id: number | null;
  notes: string | null;
  created_by_id: number | null;
  created_at: string;
}

export interface PaginatedMovements {
  items: Movement[];
  pagination: { page: number; per_page: number; total: number; pages: number };
}

export interface StockOverviewItem {
  product_id: number;
  name: string;
  category: string | null;
  base_unit: string;
  current_stock: string;
  minimum_stock: string;
  average_cost: string;
  stock_value: string;
  is_low_stock: boolean;
  is_out_of_stock: boolean;
}

export async function listMovements(params: {
  page?: number;
  per_page?: number;
  product_id?: number;
  movement_type?: string;
  reference_type?: string;
  reference_id?: number;
}): Promise<PaginatedMovements> {
  const res = await api.get<{ success: true; data: PaginatedMovements }>(
    "/api/stock/movements",
    { params }
  );
  return res.data.data;
}

export async function getStockOverview(params: {
  q?: string;
  status?: "low" | "out" | "in" | "";
}): Promise<{ items: StockOverviewItem[]; total: number }> {
  const res = await api.get<{
    success: true;
    data: { items: StockOverviewItem[]; total: number };
  }>("/api/stock/overview", { params });
  return res.data.data;
}

export async function createAdjustment(payload: {
  product_id: number;
  movement_type: "ADJUSTMENT_IN" | "ADJUSTMENT_OUT" | "DAMAGE_OUT" | "EXPIRY_OUT";
  quantity: string;
  notes: string;
}): Promise<{ movement: string; product_id: number; new_stock: string }> {
  const res = await api.post<{
    success: true;
    data: { movement: string; product_id: number; new_stock: string };
  }>("/api/stock/adjustments", payload);
  return res.data.data;
}