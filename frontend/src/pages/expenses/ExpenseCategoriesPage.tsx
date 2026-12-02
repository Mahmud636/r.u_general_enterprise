// frontend/src/pages/expenses/ExpenseCategoriesPage.tsx
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Tag, Edit, Trash2 } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/Toast";
import {
  useExpenseCategories,
  useCreateExpenseCategory,
  useUpdateExpenseCategory,
  useDeactivateExpenseCategory,
} from "../../hooks/useExpenses";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Modal } from "../../components/Modal";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Badge } from "../../components/Badge";
import { EmptyState } from "../../components/EmptyState";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { Card, CardBody } from "../../components/Card";
import type { ExpenseCategory } from "../../api/expenses";

const schema = z.object({
  name: z.string().min(2, "Min 2 chars").max(120),
  description: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export function ExpenseCategoriesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "ADMINISTRATOR";

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseCategory | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ExpenseCategory | null>(null);

  const { data, isLoading } = useExpenseCategories({ active_only: false, per_page: 100 });
  const createMut = useCreateExpenseCategory();
  const updateMut = useUpdateExpenseCategory();
  const deactivateMut = useDeactivateExpenseCategory();

  const form = useForm<FormData>({ resolver: zodResolver(schema) });

  function openCreate() {
    setEditing(null);
    form.reset({ name: "", description: "" });
    setModalOpen(true);
  }

  function openEdit(c: ExpenseCategory) {
    setEditing(c);
    form.reset({ name: c.name, description: c.description ?? "" });
    setModalOpen(true);
  }

  async function onSubmit(d: FormData) {
    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, payload: d });
        toast("success", "Category updated");
      } else {
        await createMut.mutateAsync(d);
        toast("success", "Category created");
      }
      setModalOpen(false);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await deactivateMut.mutateAsync(pendingDelete.id);
      toast("success", "Category deactivated");
      setConfirmOpen(false);
      setPendingDelete(null);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Expense Categories</h1>
          <p className="text-sm text-gray-500 mt-1">Organize your business expenses.</p>
        </div>
        {isAdmin && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Category
          </Button>
        )}
      </div>

      <Card>
        <CardBody className="p-0">
          {isLoading ? (
            <LoadingSpinner />
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              icon={<Tag className="h-7 w-7" />}
              title="No categories yet"
              description="Add expense categories to organize your spending."
            />
          ) : (
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  {isAdmin && (
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.items.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3 text-sm font-medium text-gray-900">{c.name}</td>
                    <td className="px-5 py-3 text-sm text-gray-600">{c.description || "—"}</td>
                    <td className="px-5 py-3 text-sm">
                      {c.is_active ? <Badge variant="success">Active</Badge> : <Badge variant="neutral">Inactive</Badge>}
                    </td>
                    {isAdmin && (
                      <td className="px-5 py-3 text-sm text-right whitespace-nowrap space-x-2">
                        <button onClick={() => openEdit(c)} className="text-brand-600 hover:text-brand-800">
                          <Edit className="h-4 w-4 inline" />
                        </button>
                        {c.is_active && (
                          <button
                            onClick={() => {
                              setPendingDelete(c);
                              setConfirmOpen(true);
                            }}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="h-4 w-4 inline" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardBody>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Category" : "Add Category"}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Name *" {...form.register("name")} error={form.formState.errors.name?.message} />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea {...form.register("description")} rows={2} className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMut.isPending || updateMut.isPending}>
              {editing ? "Save" : "Create"}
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
        title="Deactivate Category"
        message={`Deactivate "${pendingDelete?.name}"? Categories used by expenses cannot be deactivated.`}
        confirmLabel="Deactivate"
        destructive
        loading={deactivateMut.isPending}
      />
    </div>
  );
}