// frontend/src/api/suppliers.ts
import { api } from "./client";

export interface Supplier {
  id: number;
  name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  is_active: boolean;
  purchase_count: number;
  created_at: string;
}

export interface PaginatedSuppliers {
  items: Supplier[];
  pagination: { page: number; per_page: number; total: number; pages: number };
}

export async function listSuppliers(params: {
  page?: number;
  per_page?: number;
  q?: string;
  active_only?: boolean;
}): Promise<PaginatedSuppliers> {
  const res = await api.get<{ success: true; data: PaginatedSuppliers }>(
    "/api/suppliers",
    { params }
  );
  return res.data.data;
}

export async function getSupplier(id: number): Promise<Supplier> {
  const res = await api.get<{ success: true; data: Supplier }>(`/api/suppliers/${id}`);
  return res.data.data;
}

export interface SupplierInput {
  name: string;
  contact_person?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
}

export async function createSupplier(payload: SupplierInput): Promise<Supplier> {
  const res = await api.post<{ success: true; data: Supplier }>("/api/suppliers", payload);
  return res.data.data;
}

export async function updateSupplier(
  id: number,
  payload: Partial<SupplierInput> & { is_active?: boolean }
): Promise<Supplier> {
  const res = await api.put<{ success: true; data: Supplier }>(
    `/api/suppliers/${id}`,
    payload
  );
  return res.data.data;
}

export async function deactivateSupplier(id: number): Promise<void> {
  await api.delete(`/api/suppliers/${id}`);
}