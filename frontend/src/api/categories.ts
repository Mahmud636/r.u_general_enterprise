// frontend/src/api/categories.ts
import { api } from "./client";

export interface Category {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
  product_count: number;
  created_at: string;
}

export interface Paginated<T> {
  items: T[];
  pagination: { page: number; per_page: number; total: number; pages: number };
}

export async function listCategories(params: {
  page?: number;
  per_page?: number;
  q?: string;
  active_only?: boolean;
}): Promise<Paginated<Category>> {
  const res = await api.get<{ success: true; data: Paginated<Category> }>(
    "/api/categories",
    { params }
  );
  return res.data.data;
}

export async function getCategory(id: number): Promise<Category> {
  const res = await api.get<{ success: true; data: Category }>(`/api/categories/${id}`);
  return res.data.data;
}

export async function createCategory(payload: {
  name: string;
  description?: string | null;
}): Promise<Category> {
  const res = await api.post<{ success: true; data: Category }>("/api/categories", payload);
  return res.data.data;
}

export async function updateCategory(
  id: number,
  payload: { name?: string; description?: string | null; is_active?: boolean }
): Promise<Category> {
  const res = await api.put<{ success: true; data: Category }>(
    `/api/categories/${id}`,
    payload
  );
  return res.data.data;
}

export async function deactivateCategory(id: number): Promise<void> {
  await api.delete(`/api/categories/${id}`);
}