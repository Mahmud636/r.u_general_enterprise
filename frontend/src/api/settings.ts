// frontend/src/api/settings.ts
import { api } from "./client";

export interface BusinessSettings {
  shop_name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
  receipt_footer: string | null;
  receipt_prefix: string;
  tax_enabled: boolean;
  tax_name: string;
  tax_rate: string;
  low_stock_alerts_enabled: boolean;
  updated_at: string;
}

export async function getSettings(): Promise<BusinessSettings> {
  const res = await api.get<{ success: true; data: BusinessSettings }>("/api/settings");
  return res.data.data;
}

export interface SettingsInput {
  shop_name?: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  receipt_footer?: string | null;
  receipt_prefix?: string;
  tax_enabled?: boolean;
  tax_name?: string;
  tax_rate?: string;
  low_stock_alerts_enabled?: boolean;
}

export async function updateSettings(payload: SettingsInput): Promise<BusinessSettings> {
  const res = await api.put<{ success: true; data: BusinessSettings }>("/api/settings", payload);
  return res.data.data;
}

export async function uploadLogo(file: File): Promise<BusinessSettings> {
  const form = new FormData();
  form.append("logo", file);
  const res = await api.post<{ success: true; data: BusinessSettings }>(
    "/api/settings/logo",
    form,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
  return res.data.data;
}

export async function deleteLogo(): Promise<BusinessSettings> {
  const res = await api.delete<{ success: true; data: BusinessSettings }>("/api/settings/logo");
  return res.data.data;
}