// frontend/src/hooks/useExpenses.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
  getExpenseSummary,
  listExpenseCategories,
  createExpenseCategory,
  updateExpenseCategory,
  deactivateExpenseCategory,
  type ExpenseInput,
} from "../api/expenses";

export function useExpenses(params: {
  page?: number;
  per_page?: number;
  category_id?: number;
  q?: string;
  date_from?: string;
  date_to?: string;
}) {
  return useQuery({
    queryKey: ["expenses", params],
    queryFn: () => listExpenses(params),
  });
}

export function useCreateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ExpenseInput) => createExpense(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["expense-summary"] });
    },
  });
}

export function useUpdateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<ExpenseInput> }) =>
      updateExpense(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["expense-summary"] });
    },
  });
}

export function useDeleteExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteExpense(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["expense-summary"] });
    },
  });
}

export function useExpenseSummary() {
  return useQuery({
    queryKey: ["expense-summary"],
    queryFn: getExpenseSummary,
  });
}

export function useExpenseCategories(params: {
  page?: number;
  per_page?: number;
  q?: string;
  active_only?: boolean;
}) {
  return useQuery({
    queryKey: ["expense-categories", params],
    queryFn: () => listExpenseCategories(params),
  });
}

export function useCreateExpenseCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createExpenseCategory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["expense-categories"] }),
  });
}

export function useUpdateExpenseCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: any }) =>
      updateExpenseCategory(id, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["expense-categories"] }),
  });
}

export function useDeactivateExpenseCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deactivateExpenseCategory(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["expense-categories"] }),
  });
}