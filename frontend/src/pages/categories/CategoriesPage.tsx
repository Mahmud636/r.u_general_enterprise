// frontend/src/pages/categories/CategoriesPage.tsx
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Search, Tag, Edit, Trash2 } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/Toast";
import {
  useCategories,
  useCreateCategory,
  useUpdateCategory,
  useDeactivateCategory,
} from "../../hooks/useCategories";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Modal } from "../../components/Modal";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Badge } from "../../components/Badge";
import { EmptyState } from "../../components/EmptyState";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { Pagination } from "../../components/Pagination";
import { Card, CardBody } from "../../components/Card";
import { formatDate } from "../../utils/format";
import type { Category } from "../../api/categories";

const schema = z.object({
  name: z.string().min(2, "Min 2 chars").max(120),
  description: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export function CategoriesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "ADMINISTRATOR";

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);

  const params = { page, per_page: 20, q: search.trim() || undefined };
  const { data, isLoading, isError, error, refetch } = useCategories(params);
  const createMut = useCreateCategory();
  const updateMut = useUpdateCategory();
  const deleteMut = useDeactivateCategory();

  const form = useForm<FormData>({ resolver: zodResolver(schema) });

  function openCreate() {
    setEditing(null);
    form.reset({ name: "", description: "" });
    setModalOpen(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    form.reset({ name: cat.name, description: cat.description ?? "" });
    setModalOpen(true);
  }

  async function onSubmit(data: FormData) {
    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, payload: data });
        toast("success", "Category updated");
      } else {
        await createMut.mutateAsync(data);
        toast("success", "Category created");
      }
      setModalOpen(false);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  function askDelete(cat: Category) {
    setPendingDelete(cat);
    setConfirmOpen(true);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await deleteMut.mutateAsync(pendingDelete.id);
      toast("success", "Category deactivated");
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
          <h1 className="text-2xl font-bold text-gray-900">Categories</h1>
          <p className="text-sm text-gray-500 mt-1">
            Group your products for easier browsing and reports.
          </p>
        </div>
        {isAdmin && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Category
          </Button>
        )}
      </div>

      <Card>
        <div className="px-5 py-3 border-b border-gray-200">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search categories..."
              className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
            />
          </div>
        </div>

        <CardBody className="p-0">
          {isLoading ? (
            <LoadingSpinner />
          ) : isError ? (
            <div className="p-6 text-sm text-red-600">
              Failed to load categories: {getErrorMessage(error)}
            </div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              icon={<Tag className="h-7 w-7" />}
              title="No categories yet"
              description={
                search
                  ? "No categories match your search."
                  : "Add your first category to organize products."
              }
              action={
                isAdmin && !search ? (
                  <Button onClick={openCreate}>
                    <Plus className="h-4 w-4" /> Add Category
                  </Button>
                ) : null
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Products</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Created</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {data.items.map((cat) => (
                    <tr key={cat.id} className="hover:bg-gray-50">
                      <td className="px-5 py-3 text-sm font-medium text-gray-900">{cat.name}</td>
                      <td className="px-5 py-3 text-sm text-gray-600">
                        {cat.description || <span className="text-gray-400">—</span>}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-700">{cat.product_count}</td>
                      <td className="px-5 py-3 text-sm">
                        {cat.is_active ? (
                          <Badge variant="success">Active</Badge>
                        ) : (
                          <Badge variant="neutral">Inactive</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-500">{formatDate(cat.created_at)}</td>
                      <td className="px-5 py-3 text-sm text-right space-x-2">
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => openEdit(cat)}
                              className="text-brand-600 hover:text-brand-800"
                              title="Edit"
                            >
                              <Edit className="h-4 w-4 inline" />
                            </button>
                            {cat.is_active && (
                              <button
                                onClick={() => askDelete(cat)}
                                className="text-red-600 hover:text-red-800"
                                title="Deactivate"
                              >
                                <Trash2 className="h-4 w-4 inline" />
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Category" : "Add Category"}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Name"
            {...form.register("name")}
            error={form.formState.errors.name?.message}
            placeholder="e.g. Beverages"
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description (optional)
            </label>
            <textarea
              {...form.register("description")}
              rows={3}
              className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
              placeholder="Short description"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={createMut.isPending || updateMut.isPending}>
              {editing ? "Save Changes" : "Create"}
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
        message={`Are you sure you want to deactivate "${pendingDelete?.name}"? Products still referencing it must be reassigned first.`}
        confirmLabel="Deactivate"
        destructive
        loading={deleteMut.isPending}
      />
    </div>
  );
}