// frontend/src/api/customers.ts
import { api } from "./client";

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  credit_limit: string;
  outstanding_balance: string;
  credit_available: string;
  notes: string | null;
  is_active: boolean;
  is_walk_in: boolean;
  created_at: string;
}

export interface PaginatedCustomers {
  items: Customer[];
  pagination: { page: number; per_page: number; total: number; pages: number };
}

export async function listCustomers(params: {
  page?: number;
  per_page?: number;
  q?: string;
  active_only?: boolean;
  has_debt?: boolean;
}): Promise<PaginatedCustomers> {
  const res = await api.get<{ success: true; data: PaginatedCustomers }>(
    "/api/customers",
    { params }
  );
  return res.data.data;
}

export async function getCustomer(id: number): Promise<Customer> {
  const res = await api.get<{ success: true; data: Customer }>(`/api/customers/${id}`);
  return res.data.data;
}

export interface CustomerInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  credit_limit?: string;
  notes?: string | null;
}

export async function createCustomer(payload: CustomerInput): Promise<Customer> {
  const res = await api.post<{ success: true; data: Customer }>("/api/customers", payload);
  return res.data.data;
}

export async function updateCustomer(
  id: number,
  payload: Partial<CustomerInput> & { is_active?: boolean }
): Promise<Customer> {
  const res = await api.put<{ success: true; data: Customer }>(
    `/api/customers/${id}`,
    payload
  );
  return res.data.data;
}

export async function deactivateCustomer(id: number): Promise<void> {
  await api.delete(`/api/customers/${id}`);
}

export async function recordDebtPayment(
  id: number,
  payload: { amount: string; method: "CASH" | "BANK_TRANSFER" | "POS_CARD"; notes?: string }
): Promise<{ new_balance: string }> {
  const res = await api.post<{ success: true; data: { new_balance: string } }>(
    `/api/customers/${id}/payments`,
    payload
  );
  return res.data.data;
}