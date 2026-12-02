// frontend/src/pages/suppliers/SuppliersPage.tsx
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Search, Truck, Edit, Trash2, Phone, Mail } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/Toast";
import {
  useSuppliers,
  useCreateSupplier,
  useUpdateSupplier,
  useDeactivateSupplier,
} from "../../hooks/useSuppliers";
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
import type { Supplier } from "../../api/suppliers";

const schema = z.object({
  name: z.string().min(2, "Min 2 chars").max(200),
  contact_person: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  address: z.string().optional(),
  notes: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export function SuppliersPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "ADMINISTRATOR";

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Supplier | null>(null);

  const params = { page, per_page: 20, q: search.trim() || undefined };
  const { data, isLoading, isError, error } = useSuppliers(params);
  const createMut = useCreateSupplier();
  const updateMut = useUpdateSupplier();
  const deleteMut = useDeactivateSupplier();

  const form = useForm<FormData>({ resolver: zodResolver(schema) });

  function openCreate() {
    setEditing(null);
    form.reset({
      name: "",
      contact_person: "",
      phone: "",
      email: "",
      address: "",
      notes: "",
    });
    setModalOpen(true);
  }

  function openEdit(s: Supplier) {
    setEditing(s);
    form.reset({
      name: s.name,
      contact_person: s.contact_person ?? "",
      phone: s.phone ?? "",
      email: s.email ?? "",
      address: s.address ?? "",
      notes: s.notes ?? "",
    });
    setModalOpen(true);
  }

  async function onSubmit(d: FormData) {
    const payload = {
      name: d.name,
      contact_person: d.contact_person || null,
      phone: d.phone || null,
      email: d.email || null,
      address: d.address || null,
      notes: d.notes || null,
    };
    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, payload });
        toast("success", "Supplier updated");
      } else {
        await createMut.mutateAsync(payload);
        toast("success", "Supplier created");
      }
      setModalOpen(false);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  function askDelete(s: Supplier) {
    setPendingDelete(s);
    setConfirmOpen(true);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await deleteMut.mutateAsync(pendingDelete.id);
      toast("success", "Supplier deactivated");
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
          <h1 className="text-2xl font-bold text-gray-900">Suppliers</h1>
          <p className="text-sm text-gray-500 mt-1">
            People and businesses you buy stock from.
          </p>
        </div>
        {isAdmin && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Supplier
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
              placeholder="Search by name, phone or email..."
              className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
            />
          </div>
        </div>

        <CardBody className="p-0">
          {isLoading ? (
            <LoadingSpinner />
          ) : isError ? (
            <div className="p-6 text-sm text-red-600">
              Failed to load suppliers: {getErrorMessage(error)}
            </div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              icon={<Truck className="h-7 w-7" />}
              title="No suppliers yet"
              description={
                search
                  ? "No suppliers match your search."
                  : "Add your first supplier to start recording purchases."
              }
              action={
                isAdmin && !search ? (
                  <Button onClick={openCreate}>
                    <Plus className="h-4 w-4" /> Add Supplier
                  </Button>
                ) : null
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Supplier</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Contact</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Purchases</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Created</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {data.items.map((s) => (
                    <tr key={s.id} className="hover:bg-gray-50">
                      <td className="px-5 py-3">
                        <div className="text-sm font-medium text-gray-900">{s.name}</div>
                        {s.contact_person && (
                          <div className="text-xs text-gray-500">{s.contact_person}</div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-600">
                        {s.phone && (
                          <div className="flex items-center gap-1 text-xs">
                            <Phone className="h-3 w-3" /> {s.phone}
                          </div>
                        )}
                        {s.email && (
                          <div className="flex items-center gap-1 text-xs mt-0.5">
                            <Mail className="h-3 w-3" /> {s.email}
                          </div>
                        )}
                        {!s.phone && !s.email && (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-700">
                        {s.purchase_count}
                      </td>
                      <td className="px-5 py-3 text-sm">
                        {s.is_active ? (
                          <Badge variant="success">Active</Badge>
                        ) : (
                          <Badge variant="neutral">Inactive</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-500">
                        {formatDate(s.created_at)}
                      </td>
                      <td className="px-5 py-3 text-sm text-right whitespace-nowrap space-x-2">
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => openEdit(s)}
                              className="text-brand-600 hover:text-brand-800"
                              title="Edit"
                            >
                              <Edit className="h-4 w-4 inline" />
                            </button>
                            {s.is_active && (
                              <button
                                onClick={() => askDelete(s)}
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
        title={editing ? "Edit Supplier" : "Add Supplier"}
        size="lg"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Supplier Name *"
              {...form.register("name")}
              error={form.formState.errors.name?.message}
              placeholder="e.g. Balogun Wholesale"
            />
            <Input
              label="Contact Person"
              {...form.register("contact_person")}
              placeholder="e.g. Ibrahim"
            />
            <Input
              label="Phone"
              {...form.register("phone")}
              placeholder="e.g. 08012345678"
            />
            <Input
              label="Email"
              type="email"
              {...form.register("email")}
              error={form.formState.errors.email?.message}
              placeholder="optional"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Address
            </label>
            <textarea
              {...form.register("address")}
              rows={2}
              className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes
            </label>
            <textarea
              {...form.register("notes")}
              rows={2}
              className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
              placeholder="Optional internal notes"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMut.isPending || updateMut.isPending}>
              {editing ? "Save Changes" : "Create Supplier"}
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
        title="Deactivate Supplier"
        message={`Deactivate "${pendingDelete?.name}"? Suppliers with active purchases cannot be deactivated.`}
        confirmLabel="Deactivate"
        destructive
        loading={deleteMut.isPending}
      />
    </div>
  );
}