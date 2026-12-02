// frontend/src/hooks/useSales.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listSales,
  getSale,
  createSale,
  reverseSale,
  type SaleInput,
} from "../api/sales";

export function useSales(params: {
  page?: number;
  per_page?: number;
  status?: string;
  customer_id?: number;
  cashier_id?: number;
  q?: string;
}) {
  return useQuery({
    queryKey: ["sales", params],
    queryFn: () => listSales(params),
  });
}

export function useSale(id: number | null) {
  return useQuery({
    queryKey: ["sales", id],
    queryFn: () => getSale(id!),
    enabled: !!id,
  });
}

export function useCreateSale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: SaleInput) => createSale(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
    },
  });
}

export function useReverseSale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => reverseSale(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
    },
  });
}