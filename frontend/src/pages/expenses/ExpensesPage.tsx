// frontend/src/pages/expenses/ExpensesPage.tsx
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Search, Wallet, Edit, Trash2, TrendingDown } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/Toast";
import {
  useExpenses,
  useCreateExpense,
  useUpdateExpense,
  useDeleteExpense,
  useExpenseSummary,
  useExpenseCategories,
} from "../../hooks/useExpenses";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Modal } from "../../components/Modal";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Badge } from "../../components/Badge";
import { EmptyState } from "../../components/EmptyState";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { Pagination } from "../../components/Pagination";
import { Card, CardBody } from "../../components/Card";
import { formatNaira, formatDate } from "../../utils/format";
import type { Expense, ExpensePaymentMethod } from "../../api/expenses";

const schema = z.object({
  category_id: z.coerce.number().int().positive("Choose a category"),
  amount: z.string().refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) > 0, "> 0"),
  description: z.string().min(2, "Min 2 chars"),
  expense_date: z.string().min(1, "Required"),
  payment_method: z.enum(["CASH", "BANK_TRANSFER", "POS_CARD", "CHEQUE", "OTHER"]),
  reference: z.string().optional(),
  notes: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

const METHOD_LABELS: Record<ExpensePaymentMethod, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank Transfer",
  POS_CARD: "POS Card",
  CHEQUE: "Cheque",
  OTHER: "Other",
};

const METHOD_VARIANTS: Record<ExpensePaymentMethod, "success" | "info" | "neutral" | "warning"> = {
  CASH: "success",
  BANK_TRANSFER: "info",
  POS_CARD: "neutral",
  CHEQUE: "warning",
  OTHER: "neutral",
};

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ExpensesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "ADMINISTRATOR";

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | "">("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Expense | null>(null);

  const { data: categoriesData } = useExpenseCategories({ active_only: true, per_page: 100 });
  const { data: summary } = useExpenseSummary();

  const params = {
    page,
    per_page: 20,
    q: search.trim() || undefined,
    category_id: categoryFilter === "" ? undefined : Number(categoryFilter),
  };
  const { data, isLoading, isError, error } = useExpenses(params);
  const createMut = useCreateExpense();
  const updateMut = useUpdateExpense();
  const deleteMut = useDeleteExpense();

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      category_id: 0,
      amount: "0",
      description: "",
      expense_date: todayISO(),
      payment_method: "CASH",
      reference: "",
      notes: "",
    },
  });

  function openCreate() {
    setEditing(null);
    form.reset({
      category_id: 0,
      amount: "",
      description: "",
      expense_date: todayISO(),
      payment_method: "CASH",
      reference: "",
      notes: "",
    });
    setModalOpen(true);
  }

  function openEdit(e: Expense) {
    setEditing(e);
    form.reset({
      category_id: e.category_id,
      amount: e.amount,
      description: e.description,
      expense_date: e.expense_date.slice(0, 10),
      payment_method: e.payment_method,
      reference: e.reference ?? "",
      notes: e.notes ?? "",
    });
    setModalOpen(true);
  }

  async function onSubmit(d: FormData) {
    const payload = {
      category_id: d.category_id,
      amount: d.amount,
      description: d.description,
      expense_date: new Date(d.expense_date + "T00:00:00").toISOString(),
      payment_method: d.payment_method,
      reference: d.reference || null,
      notes: d.notes || null,
    };
    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, payload });
        toast("success", "Expense updated");
      } else {
        await createMut.mutateAsync(payload);
        toast("success", "Expense recorded");
      }
      setModalOpen(false);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await deleteMut.mutateAsync(pendingDelete.id);
      toast("success", "Expense deleted");
      setConfirmOpen(false);
      setPendingDelete(null);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Expenses</h1>
          <p className="text-sm text-gray-500 mt-1">
            Track money going out of the business.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> Add Expense
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardBody className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase">Today</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{formatNaira(summary?.today ?? "0")}</p>
            </div>
            <div className="rounded-lg bg-brand-50 p-2">
              <TrendingDown className="h-5 w-5 text-brand-600" />
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs font-medium text-gray-500 uppercase">This Week</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{formatNaira(summary?.this_week ?? "0")}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs font-medium text-gray-500 uppercase">This Month</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{formatNaira(summary?.this_month ?? "0")}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs font-medium text-gray-500 uppercase">This Year</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{formatNaira(summary?.this_year ?? "0")}</p>
          </CardBody>
        </Card>
      </div>

      <Card>
        <div className="px-5 py-3 border-b border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by description..."
              className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value === "" ? "" : Number(e.target.value));
              setPage(1);
            }}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">All categories</option>
            {categoriesData?.items.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <CardBody className="p-0">
          {isLoading ? (
            <LoadingSpinner />
          ) : isError ? (
            <div className="p-6 text-sm text-red-600">
              Failed to load: {getErrorMessage(error)}
            </div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-7 w-7" />}
              title="No expenses yet"
              description="Record your first expense to track money going out."
              action={
                !search && categoryFilter === "" ? (
                  <Button onClick={openCreate}>
                    <Plus className="h-4 w-4" /> Add Expense
                  </Button>
                ) : null
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Method</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Amount</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {data.items.map((e) => (
                    <tr key={e.id} className="hover:bg-gray-50">
                      <td className="px-5 py-3 text-sm text-gray-700 whitespace-nowrap">
                        {formatDate(e.expense_date)}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-700">{e.category_name}</td>
                      <td className="px-5 py-3 text-sm text-gray-900">{e.description}</td>
                      <td className="px-5 py-3 text-sm">
                        <Badge variant={METHOD_VARIANTS[e.payment_method]}>
                          {METHOD_LABELS[e.payment_method]}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-sm text-right font-semibold text-red-700">
                        {formatNaira(e.amount)}
                      </td>
                      <td className="px-5 py-3 text-sm text-right whitespace-nowrap space-x-2">
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => openEdit(e)}
                              className="text-brand-600 hover:text-brand-800"
                              title="Edit"
                            >
                              <Edit className="h-4 w-4 inline" />
                            </button>
                            <button
                              onClick={() => {
                                setPendingDelete(e);
                                setConfirmOpen(true);
                              }}
                              className="text-red-600 hover:text-red-800"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4 inline" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50">
                  <tr>
                    <td colSpan={4} className="px-5 py-3 text-sm font-medium text-right text-gray-700">
                      Total (filtered):
                    </td>
                    <td className="px-5 py-3 text-sm text-right font-bold text-red-700">
                      {formatNaira(data.total_amount)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardBody>

        {data && data.items.length > 0 && (
          <div className="px-5 py-3 border-t border-gray-200">
            <Pagination
              page={data.pagination.page}
              pages={data.pagination.pages}
              total={data.pagination.total}
              perPage={data.pagination.per_page}
              onPageChange={setPage}
            />
          </div>
        )}
      </Card>

      {/* Create/Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Expense" : "Add Expense"}
        size="lg"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Category *"
              {...form.register("category_id")}
              error={form.formState.errors.category_id?.message}
            >
              <option value={0}>Select category...</option>
              {categoriesData?.items.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
            <Input
              label="Amount (₦) *"
              type="number"
              step="0.01"
              min="0.01"
              {...form.register("amount")}
              error={form.formState.errors.amount?.message}
            />
            <Input
              label="Date *"
              type="date"
              {...form.register("expense_date")}
              error={form.formState.errors.expense_date?.message}
            />
            <Select label="Payment Method *" {...form.register("payment_method")}>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="POS_CARD">POS Card</option>
              <option value="CHEQUE">Cheque</option>
              <option value="OTHER">Other</option>
            </Select>
          </div>
          <Input
            label="Description *"
            {...form.register("description")}
            error={form.formState.errors.description?.message}
            placeholder="e.g. Monthly shop rent for December"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Reference (optional)" {...form.register("reference")} />
            <Input label="Notes (optional)" {...form.register("notes")} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMut.isPending || updateMut.isPending}>
              {editing ? "Save Changes" : "Record Expense"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setPendingDelete(null);
        }}
        onConfirm={confirmDelete}
        title="Delete Expense"
        message={`Delete "${pendingDelete?.description}"? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        loading={deleteMut.isPending}
      />
    </div>
  );
}