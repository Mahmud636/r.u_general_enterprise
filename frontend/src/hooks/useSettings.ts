// frontend/src/hooks/useSettings.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";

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
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await api.get<{ success: true; data: BusinessSettings }>("/api/settings");
      return res.data.data;
    },
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<BusinessSettings>) => {
      const res = await api.put<{ success: true; data: BusinessSettings }>("/api/settings", payload);
      return res.data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["settings"] }),
  });
}

export function useUploadLogo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append("logo", file);
      const res = await api.post<{ success: true; data: BusinessSettings }>(
        "/api/settings/logo",
        form,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      return res.data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["settings"] }),
  });
}

export function useDeleteLogo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      // Backend may not have a DELETE /api/settings/logo — we null it via update
      const res = await api.put<{ success: true; data: BusinessSettings }>("/api/settings", {
        logo_url: null,
      });
      return res.data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["settings"] }),
  });
}