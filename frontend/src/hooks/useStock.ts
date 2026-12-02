// frontend/src/hooks/useStock.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listMovements,
  getStockOverview,
  createAdjustment,
} from "../api/stock";

export function useMovements(params: {
  page?: number;
  per_page?: number;
  product_id?: number;
  movement_type?: string;
  reference_type?: string;
  reference_id?: number;
}) {
  return useQuery({
    queryKey: ["stock", "movements", params],
    queryFn: () => listMovements(params),
  });
}

export function useStockOverview(params: { q?: string; status?: "low" | "out" | "in" | "" }) {
  return useQuery({
    queryKey: ["stock", "overview", params],
    queryFn: () => getStockOverview(params),
  });
}

export function useCreateAdjustment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createAdjustment,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
  });
}