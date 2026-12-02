// frontend/src/hooks/useSuppliers.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listSuppliers,
  createSupplier,
  updateSupplier,
  deactivateSupplier,
  type Supplier,
  type SupplierInput,
} from "../api/suppliers";

export function useSuppliers(params: {
  page?: number;
  per_page?: number;
  q?: string;
  active_only?: boolean;
}) {
  return useQuery({
    queryKey: ["suppliers", params],
    queryFn: () => listSuppliers(params),
  });
}

export function useCreateSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: SupplierInput) => createSupplier(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["suppliers"] }),
  });
}

export function useUpdateSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<Supplier> & { is_active?: boolean } }) =>
      updateSupplier(id, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["suppliers"] }),
  });
}

export function useDeactivateSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deactivateSupplier(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["suppliers"] }),
  });
}