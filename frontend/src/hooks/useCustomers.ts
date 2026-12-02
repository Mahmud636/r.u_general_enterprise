// frontend/src/hooks/useCustomers.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  deactivateCustomer,
  recordDebtPayment,
  type Customer,
  type CustomerInput,
} from "../api/customers";

export function useCustomers(params: {
  page?: number;
  per_page?: number;
  q?: string;
  active_only?: boolean;
  has_debt?: boolean;
}) {
  return useQuery({
    queryKey: ["customers", params],
    queryFn: () => listCustomers(params),
  });
}

export function useCustomer(id: number | null) {
  return useQuery({
    queryKey: ["customers", id],
    queryFn: () => getCustomer(id!),
    enabled: !!id,
  });
}

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CustomerInput) => createCustomer(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customers"] }),
  });
}

export function useUpdateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Partial<Customer> & { is_active?: boolean };
    }) => updateCustomer(id, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customers"] }),
  });
}

export function useDeactivateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deactivateCustomer(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customers"] }),
  });
}

export function useRecordDebtPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: { amount: string; method: "CASH" | "BANK_TRANSFER" | "POS_CARD"; notes?: string };
    }) => recordDebtPayment(id, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customers"] }),
  });
}