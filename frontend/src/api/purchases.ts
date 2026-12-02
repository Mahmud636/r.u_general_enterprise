// frontend/src/api/purchases.ts
import { api } from "./client";

export type PurchaseStatus =
  | "DRAFT"
  | "ORDERED"
  | "PARTIALLY_RECEIVED"
  | "RECEIVED"
  | "CANCELLED";

export interface PurchaseItem {
  id: number;
  product_id: number;
  product_name: string | null;
  unit_name: string;
  quantity: string;
  conversion_factor: string;
  base_quantity: string;
  unit_cost: string;
  line_total: string;
}

export interface Purchase {
  id: number;
  reference: string;
  supplier_id: number;
  supplier_name: string | null;
  status: PurchaseStatus;
  total_cost: string;
  amount_paid: string;
  balance_due: string;
  notes: string | null;
  received_at: string | null;
  created_by_id: number | null;
  created_at: string;
  updated_at: string;
  items?: PurchaseItem[];
}

export interface PaginatedPurchases {
  items: Purchase[];
  pagination: { page: number; per_page: number; total: number; pages: number };
}

export async function listPurchases(params: {
  page?: number;
  per_page?: number;
  status?: string;
  supplier_id?: number;
  q?: string;
}): Promise<PaginatedPurchases> {
  const res = await api.get<{ success: true; data: PaginatedPurchases }>(
    "/api/purchases",
    { params }
  );
  return res.data.data;
}

export async function getPurchase(id: number): Promise<Purchase> {
  const res = await api.get<{ success: true; data: Purchase }>(`/api/purchases/${id}`);
  return res.data.data;
}

export interface PurchaseItemInput {
  product_id: number;
  unit_name: string;
  quantity: string;
  unit_cost: string;
}

export interface PurchaseInput {
  supplier_id: number;
  amount_paid?: string;
  notes?: string | null;
  items: PurchaseItemInput[];
}

export async function createPurchase(payload: PurchaseInput): Promise<Purchase> {
  const res = await api.post<{ success: true; data: Purchase }>("/api/purchases", payload);
  return res.data.data;
}

export async function updatePurchase(
  id: number,
  payload: { amount_paid?: string; notes?: string | null; items?: PurchaseItemInput[] }
): Promise<Purchase> {
  const res = await api.put<{ success: true; data: Purchase }>(
    `/api/purchases/${id}`,
    payload
  );
  return res.data.data;
}

export async function receivePurchase(id: number): Promise<Purchase> {
  const res = await api.post<{ success: true; data: Purchase; message: string }>(
    `/api/purchases/${id}/receive`
  );
  return res.data.data;
}

export async function cancelPurchase(id: number): Promise<Purchase> {
  const res = await api.post<{ success: true; data: Purchase }>(
    `/api/purchases/${id}/cancel`
  );
  return res.data.data;
}