// frontend/src/hooks/usePurchases.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listPurchases,
  getPurchase,
  createPurchase,
  updatePurchase,
  receivePurchase,
  cancelPurchase,
  type PurchaseInput,
  type PurchaseItemInput,
} from "../api/purchases";

export function usePurchases(params: {
  page?: number;
  per_page?: number;
  status?: string;
  supplier_id?: number;
  q?: string;
}) {
  return useQuery({
    queryKey: ["purchases", params],
    queryFn: () => listPurchases(params),
  });
}

export function usePurchase(id: number | null) {
  return useQuery({
    queryKey: ["purchases", id],
    queryFn: () => getPurchase(id!),
    enabled: !!id,
  });
}

export function useCreatePurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: PurchaseInput) => createPurchase(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["purchases"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

export function useUpdatePurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: { amount_paid?: string; notes?: string | null; items?: PurchaseItemInput[] };
    }) => updatePurchase(id, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["purchases"] }),
  });
}

export function useReceivePurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => receivePurchase(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["purchases"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

export function useCancelPurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => cancelPurchase(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["purchases"] }),
  });
}