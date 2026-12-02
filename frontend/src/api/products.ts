// frontend/src/api/products.ts
import { api } from "./client";

export interface ProductUnit {
  id?: number;
  unit_name: string;
  conversion_factor: string; // Decimal as string
}

export interface Product {
  id: number;
  name: string;
  sku: string | null;
  barcode: string | null;
  description: string | null;
  category_id: number;
  category_name: string | null;
  purchase_cost: string;
  selling_price: string;
  base_unit: string;
  current_stock: string;
  minimum_stock: string;
  image_url: string | null;
  is_active: boolean;
  is_low_stock: boolean;
  is_out_of_stock: boolean;
  units: ProductUnit[];
  created_at: string;
  updated_at: string;
}

export interface PaginatedProducts {
  items: Product[];
  pagination: { page: number; per_page: number; total: number; pages: number };
}

export async function listProducts(params: {
  page?: number;
  per_page?: number;
  q?: string;
  category_id?: number;
  stock?: "low" | "out" | "in" | "";
  active_only?: boolean;
}): Promise<PaginatedProducts> {
  const res = await api.get<{ success: true; data: PaginatedProducts }>("/api/products", {
    params,
  });
  return res.data.data;
}

export async function getProduct(id: number): Promise<Product> {
  const res = await api.get<{ success: true; data: Product }>(`/api/products/${id}`);
  return res.data.data;
}

export interface ProductInput {
  name: string;
  sku?: string | null;
  barcode?: string | null;
  description?: string | null;
  category_id: number;
  purchase_cost: string;
  selling_price: string;
  base_unit: string;
  minimum_stock?: string;
  units?: { unit_name: string; conversion_factor: string }[];
}

export async function createProduct(payload: ProductInput): Promise<Product> {
  const res = await api.post<{ success: true; data: Product }>("/api/products", payload);
  return res.data.data;
}

export async function updateProduct(
  id: number,
  payload: Partial<ProductInput> & { is_active?: boolean }
): Promise<Product> {
  const res = await api.put<{ success: true; data: Product }>(
    `/api/products/${id}`,
    payload
  );
  return res.data.data;
}

export async function deactivateProduct(id: number): Promise<void> {
  await api.delete(`/api/products/${id}`);
}

export async function uploadProductImage(id: number, file: File): Promise<Product> {
  const form = new FormData();
  form.append("image", file);
  const res = await api.post<{ success: true; data: Product }>(
    `/api/products/${id}/image`,
    form,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
  return res.data.data;
}