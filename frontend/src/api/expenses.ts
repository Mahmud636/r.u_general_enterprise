// frontend/src/api/expenses.ts
import { api } from "./client";

export type ExpensePaymentMethod = "CASH" | "BANK_TRANSFER" | "POS_CARD" | "CHEQUE" | "OTHER";

export interface ExpenseCategory {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Expense {
  id: number;
  category_id: number;
  category_name: string | null;
  amount: string;
  description: string;
  expense_date: string;
  payment_method: ExpensePaymentMethod;
  reference: string | null;
  notes: string | null;
  recorded_by_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface PaginatedExpenses {
  items: Expense[];
  pagination: { page: number; per_page: number; total: number; pages: number };
  total_amount: string;
}

export interface ExpenseSummary {
  today: string;
  this_week: string;
  this_month: string;
  this_year: string;
}

export async function listExpenses(params: {
  page?: number;
  per_page?: number;
  category_id?: number;
  q?: string;
  date_from?: string;
  date_to?: string;
}): Promise<PaginatedExpenses> {
  const res = await api.get<{ success: true; data: PaginatedExpenses }>("/api/expenses", { params });
  return res.data.data;
}

export interface ExpenseInput {
  category_id: number;
  amount: string;
  description: string;
  expense_date: string;
  payment_method?: ExpensePaymentMethod;
  reference?: string | null;
  notes?: string | null;
}

export async function createExpense(payload: ExpenseInput): Promise<Expense> {
  const res = await api.post<{ success: true; data: Expense }>("/api/expenses", payload);
  return res.data.data;
}

export async function updateExpense(id: number, payload: Partial<ExpenseInput>): Promise<Expense> {
  const res = await api.put<{ success: true; data: Expense }>(`/api/expenses/${id}`, payload);
  return res.data.data;
}

export async function deleteExpense(id: number): Promise<void> {
  await api.delete(`/api/expenses/${id}`);
}

export async function getExpenseSummary(): Promise<ExpenseSummary> {
  const res = await api.get<{ success: true; data: ExpenseSummary }>("/api/expenses/summary");
  return res.data.data;
}

// --- Categories ---

export async function listExpenseCategories(params: {
  page?: number;
  per_page?: number;
  q?: string;
  active_only?: boolean;
}): Promise<{ items: ExpenseCategory[]; pagination: any }> {
  const res = await api.get<{ success: true; data: { items: ExpenseCategory[]; pagination: any } }>(
    "/api/expense-categories",
    { params }
  );
  return res.data.data;
}

export async function createExpenseCategory(payload: {
  name: string;
  description?: string | null;
}): Promise<ExpenseCategory> {
  const res = await api.post<{ success: true; data: ExpenseCategory }>(
    "/api/expense-categories",
    payload
  );
  return res.data.data;
}

export async function updateExpenseCategory(
  id: number,
  payload: { name?: string; description?: string | null; is_active?: boolean }
): Promise<ExpenseCategory> {
  const res = await api.put<{ success: true; data: ExpenseCategory }>(
    `/api/expense-categories/${id}`,
    payload
  );
  return res.data.data;
}

export async function deactivateExpenseCategory(id: number): Promise<void> {
  await api.delete(`/api/expense-categories/${id}`);
}