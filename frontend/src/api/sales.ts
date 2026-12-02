// frontend/src/api/sales.ts
import { api } from "./client";

export type SaleStatus = "COMPLETED" | "REVERSED" | "PARTIALLY_REFUNDED";
export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "POS_CARD" | "CREDIT";

export interface SaleItem {
  id: number;
  product_id: number;
  product_name: string | null;
  unit_name: string;
  quantity: string;
  conversion_factor: string;
  base_quantity: string;
  unit_price: string;
  cost_at_sale: string;
  line_total: string;
  line_cost: string;
  line_profit: string;
}

export interface SalePayment {
  id: number;
  sale_id: number;
  amount: string;
  method: PaymentMethod;
  is_confirmed: boolean;
  reference: string | null;
  notes: string | null;
  received_by_id: number | null;
  created_at: string;
}

export interface Sale {
  id: number;
  reference: string;
  customer_id: number;
  customer_name: string | null;
  cashier_id: number | null;
  status: SaleStatus;
  subtotal: string;
  discount: string;
  total: string;
  total_cost: string;
  gross_profit: string;
  amount_paid: string;
  notes: string | null;
  reversed_at: string | null;
  created_at: string;
  items?: SaleItem[];
  payments?: SalePayment[];
}

export interface PaginatedSales {
  items: Sale[];
  pagination: { page: number; per_page: number; total: number; pages: number };
}

export interface SaleItemInput {
  product_id: number;
  unit_name: string;
  quantity: string;
  unit_price: string;
}

export interface SalePaymentInput {
  method: "CASH" | "BANK_TRANSFER" | "POS_CARD";
  amount: string;
  reference?: string | null;
}

export interface SaleInput {
  customer_id: number;
  discount?: string;
  notes?: string | null;
  items: SaleItemInput[];
  payments: SalePaymentInput[];
}

export async function listSales(params: {
  page?: number;
  per_page?: number;
  status?: string;
  customer_id?: number;
  cashier_id?: number;
  q?: string;
}): Promise<PaginatedSales> {
  const res = await api.get<{ success: true; data: PaginatedSales }>("/api/sales", { params });
  return res.data.data;
}

export async function getSale(id: number): Promise<Sale> {
  const res = await api.get<{ success: true; data: Sale }>(`/api/sales/${id}`);
  return res.data.data;
}

export async function createSale(payload: SaleInput): Promise<Sale> {
  const res = await api.post<{ success: true; data: Sale }>("/api/sales", payload);
  return res.data.data;
}

export async function reverseSale(id: number): Promise<Sale> {
  const res = await api.post<{ success: true; data: Sale }>(`/api/sales/${id}/reverse`);
  return res.data.data;
}