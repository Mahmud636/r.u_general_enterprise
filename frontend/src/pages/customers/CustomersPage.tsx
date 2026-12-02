// frontend/src/pages/customers/CustomersPage.tsx
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Search, Users, Edit, Trash2, Wallet, Phone } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/Toast";
import {
  useCustomers,
  useCreateCustomer,
  useUpdateCustomer,
  useDeactivateCustomer,
  useRecordDebtPayment,
} from "../../hooks/useCustomers";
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
import { formatNaira } from "../../utils/format";
import type { Customer } from "../../api/customers";

const schema = z.object({
  name: z.string().min(2, "Min 2 chars").max(200),
  phone: z.string().optional(),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  address: z.string().optional(),
  credit_limit: z.string(),
  notes: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

const paymentSchema = z.object({
  amount: z.string().refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) > 0, "> 0"),
  method: z.enum(["CASH", "BANK_TRANSFER", "POS_CARD"]),
  notes: z.string().optional(),
});
type PaymentData = z.infer<typeof paymentSchema>;

export function CustomersPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "ADMINISTRATOR";

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debtFilter, setDebtFilter] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Customer | null>(null);

  const [paymentTarget, setPaymentTarget] = useState<Customer | null>(null);

  const params = {
    page,
    per_page: 20,
    q: search.trim() || undefined,
    has_debt: debtFilter || undefined,
  };
  const { data, isLoading, isError, error } = useCustomers(params);
  const createMut = useCreateCustomer();
  const updateMut = useUpdateCustomer();
  const deleteMut = useDeactivateCustomer();
  const payMut = useRecordDebtPayment();

  const form = useForm<FormData>({ resolver: zodResolver(schema) });
  const payForm = useForm<PaymentData>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { method: "CASH", amount: "0" },
  });

  function openCreate() {
    setEditing(null);
    form.reset({
      name: "", phone: "", email: "", address: "", credit_limit: "0", notes: "",
    });
    setModalOpen(true);
  }

  function openEdit(c: Customer) {
    setEditing(c);
    form.reset({
      name: c.name,
      phone: c.phone ?? "",
      email: c.email ?? "",
      address: c.address ?? "",
      credit_limit: c.credit_limit,
      notes: c.notes ?? "",
    });
    setModalOpen(true);
  }

  async function onSubmit(d: FormData) {
    const payload = {
      name: d.name,
      phone: d.phone || null,
      email: d.email || null,
      address: d.address || null,
      credit_limit: d.credit_limit || "0",
      notes: d.notes || null,
    };
    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, payload });
        toast("success", "Customer updated");
      } else {
        await createMut.mutateAsync(payload);
        toast("success", "Customer created");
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
      toast("success", "Customer deactivated");
      setConfirmOpen(false);
      setPendingDelete(null);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  async function submitPayment(d: PaymentData) {
    if (!paymentTarget) return;
    try {
      const res = await payMut.mutateAsync({
        id: paymentTarget.id,
        payload: { amount: d.amount, method: d.method, notes: d.notes },
      });
      toast("success", `Payment recorded. New balance: ${formatNaira(res.new_balance)}`);
      setPaymentTarget(null);
      payForm.reset();
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage customer accounts, credit limits and debts.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> Add Customer
        </Button>
      </div>

      <Card>
        <div className="px-5 py-3 border-b border-gray-200 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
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
          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={debtFilter}
              onChange={(e) => {
                setDebtFilter(e.target.checked);
                setPage(1);
              }}
              className="rounded"
            />
            With debt only
          </label>
        </div>

        <CardBody className="p-0">
          {isLoading ? (
            <LoadingSpinner />
          ) : isError ? (
            <div className="p-6 text-sm text-red-600">
              Failed to load customers: {getErrorMessage(error)}
            </div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              icon={<Users className="h-7 w-7" />}
              title="No customers yet"
              description={
                search || debtFilter
                  ? "No customers match your filters."
                  : "Add your first customer to start tracking credit."
              }
              action={
                !search && !debtFilter ? (
                  <Button onClick={openCreate}>
                    <Plus className="h-4 w-4" /> Add Customer
                  </Button>
                ) : null
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Phone</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Credit Limit</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Owed</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Available</th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {data.items.map((c) => {
                    const owed = parseFloat(c.outstanding_balance) > 0;
                    return (
                      <tr key={c.id} className="hover:bg-gray-50">
                        <td className="px-5 py-3">
                          <div className="text-sm font-medium text-gray-900">
                            {c.name}
                            {c.is_walk_in && (
                              <Badge variant="info">Default</Badge>
                            )}
                          </div>
                          {c.email && (
                            <div className="text-xs text-gray-500">{c.email}</div>
                          )}
                        </td>
                        <td className="px-5 py-3 text-sm text-gray-700">
                          {c.phone ? (
                            <span className="flex items-center gap-1">
                              <Phone className="h-3 w-3" /> {c.phone}
                            </span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-sm text-right text-gray-700">
                          {formatNaira(c.credit_limit)}
                        </td>
                        <td className={`px-5 py-3 text-sm text-right font-medium ${owed ? "text-red-600" : "text-gray-500"}`}>
                          {formatNaira(c.outstanding_balance)}
                        </td>
                        <td className="px-5 py-3 text-sm text-right text-gray-700">
                          {formatNaira(c.credit_available)}
                        </td>
                        <td className="px-5 py-3 text-sm">
                          {c.is_active ? (
                            <Badge variant="success">Active</Badge>
                          ) : (
                            <Badge variant="neutral">Inactive</Badge>
                          )}
                        </td>
                        <td className="px-5 py-3 text-sm text-right whitespace-nowrap space-x-2">
                          {owed && !c.is_walk_in && (
                            <button
                              onClick={() => {
                                setPaymentTarget(c);
                                payForm.reset({
                                  method: "CASH",
                                  amount: c.outstanding_balance,
                                  notes: "",
                                });
                              }}
                              className="text-green-600 hover:text-green-800"
                              title="Record Payment"
                            >
                              <Wallet className="h-4 w-4 inline" />
                            </button>
                          )}
                          {isAdmin && !c.is_walk_in && (
                            <>
                              <button
                                onClick={() => openEdit(c)}
                                className="text-brand-600 hover:text-brand-800"
                                title="Edit"
                              >
                                <Edit className="h-4 w-4 inline" />
                              </button>
                              {c.is_active && !owed && (
                                <button
                                  onClick={() => {
                                    setPendingDelete(c);
                                    setConfirmOpen(true);
                                  }}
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
                    );
                  })}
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

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Customer" : "Add Customer"}
        size="lg"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Name *" {...form.register("name")} error={form.formState.errors.name?.message} />
            <Input label="Phone" {...form.register("phone")} />
            <Input label="Email" type="email" {...form.register("email")} error={form.formState.errors.email?.message} />
            <Input
              label="Credit Limit (₦)"
              type="number"
              step="0.01"
              min="0"
              {...form.register("credit_limit")}
              hint="0 = no credit allowed"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
            <textarea {...form.register("address")} rows={2} className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea {...form.register("notes")} rows={2} className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMut.isPending || updateMut.isPending}>
              {editing ? "Save Changes" : "Create"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Debt Payment Modal */}
      <Modal
        open={!!paymentTarget}
        onClose={() => setPaymentTarget(null)}
        title="Record Debt Payment"
      >
        {paymentTarget && (
          <form onSubmit={payForm.handleSubmit(submitPayment)} className="space-y-4">
            <div className="rounded-lg bg-gray-50 p-3 text-sm">
              <div className="font-medium text-gray-900">{paymentTarget.name}</div>
              <div className="text-red-600">
                Current balance: <strong>{formatNaira(paymentTarget.outstanding_balance)}</strong>
              </div>
            </div>
            <Input
              label="Amount (₦)"
              type="number"
              step="0.01"
              min="0.01"
              {...payForm.register("amount")}
              error={payForm.formState.errors.amount?.message}
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Method</label>
              <select
                {...payForm.register("method")}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white"
              >
                <option value="CASH">Cash</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="POS_CARD">POS Card</option>
              </select>
            </div>
            <Input label="Notes (optional)" {...payForm.register("notes")} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setPaymentTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={payMut.isPending}>
                Record Payment
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setPendingDelete(null);
        }}
        onConfirm={confirmDelete}
        title="Deactivate Customer"
        message={`Deactivate "${pendingDelete?.name}"?`}
        confirmLabel="Deactivate"
        destructive
        loading={deleteMut.isPending}
      />
    </div>
  );
}