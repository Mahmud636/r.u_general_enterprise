// frontend/src/pages/purchases/NewPurchasePage.tsx
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";

import { useToast } from "../../components/Toast";
import { useSuppliers } from "../../hooks/useSuppliers";
import { useProducts } from "../../hooks/useProducts";
import { useCreatePurchase } from "../../hooks/usePurchases";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Card, CardBody, CardHeader } from "../../components/Card";
import { formatNaira } from "../../utils/format";

interface LineItem {
  key: string;
  product_id: number | "";
  unit_name: string;
  quantity: string;
  unit_cost: string;
}

export function NewPurchasePage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const { data: suppliers } = useSuppliers({ active_only: true, per_page: 100 });
  const { data: products } = useProducts({ active_only: true, per_page: 100 });
  const createMut = useCreatePurchase();

  const [supplierId, setSupplierId] = useState<number | "">("");
  const [amountPaid, setAmountPaid] = useState("0.00");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<LineItem[]>([
    { key: crypto.randomUUID(), product_id: "", unit_name: "", quantity: "1", unit_cost: "0" },
  ]);

  function addRow() {
    setItems((prev) => [
      ...prev,
      { key: crypto.randomUUID(), product_id: "", unit_name: "", quantity: "1", unit_cost: "0" },
    ]);
  }

  function removeRow(key: string) {
    setItems((prev) => prev.filter((r) => r.key !== key));
  }

  function updateRow(key: string, patch: Partial<LineItem>) {
    setItems((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function getProduct(id: number | "") {
    if (id === "") return null;
    return products?.items.find((p) => p.id === id) ?? null;
  }

  function calcLineTotal(row: LineItem): number {
    const product = getProduct(row.product_id);
    if (!product) return 0;
    let factor = 1;
    if (row.unit_name && row.unit_name !== product.base_unit) {
      const unit = product.units.find((u) => u.unit_name === row.unit_name);
      factor = unit ? parseFloat(unit.conversion_factor) : 1;
    }
    return parseFloat(row.quantity || "0") * factor * parseFloat(row.unit_cost || "0");
  }

  const grandTotal = items.reduce((sum, r) => sum + calcLineTotal(r), 0);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supplierId) {
      toast("error", "Please select a supplier.");
      return;
    }
    const validItems = items.filter(
      (r) => r.product_id !== "" && r.unit_name && parseFloat(r.quantity) > 0
    );
    if (validItems.length === 0) {
      toast("error", "Add at least one item.");
      return;
    }

    try {
      const purchase = await createMut.mutateAsync({
        supplier_id: Number(supplierId),
        amount_paid: amountPaid || "0.00",
        notes: notes || null,
        items: validItems.map((r) => ({
          product_id: Number(r.product_id),
          unit_name: r.unit_name,
          quantity: r.quantity,
          unit_cost: r.unit_cost,
        })),
      });
      toast("success", `Purchase ${purchase.reference} created as draft.`);
      navigate("/purchases");
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex items-center gap-3">
        <Link to="/purchases" className="text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">New Purchase</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Record a purchase from a supplier. Stock is added when you receive it.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <Card>
          <CardHeader title="Purchase Details" />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Supplier *
                </label>
                <select
                  value={supplierId}
                  onChange={(e) =>
                    setSupplierId(e.target.value === "" ? "" : Number(e.target.value))
                  }
                  className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
                >
                  <option value="">Select supplier...</option>
                  {suppliers?.items.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label="Amount Paid Now (₦)"
                type="number"
                step="0.01"
                min="0"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                hint="Leave 0 to pay later"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
                placeholder="Optional"
              />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Items" subtitle="Select a product, choose the purchase unit, and set cost per unit." />
          <CardBody className="space-y-3">
            {items.map((row, idx) => {
              const product = getProduct(row.product_id);
              const unitOptions = product
                ? [
                    { name: product.base_unit, factor: 1 },
                    ...product.units.map((u) => ({
                      name: u.unit_name,
                      factor: parseFloat(u.conversion_factor),
                    })),
                  ]
                : [];
              const lineTotal = calcLineTotal(row);

              return (
                <div key={row.key} className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-end bg-gray-50 p-3 rounded-lg">
                  <div className="lg:col-span-4">
                    <label className="block text-xs text-gray-500 mb-1">Product</label>
                    <select
                      value={row.product_id}
                      onChange={(e) => {
                        const pid = e.target.value === "" ? "" : Number(e.target.value);
                        const p = getProduct(pid);
                        updateRow(row.key, {
                          product_id: pid,
                          unit_name: p ? p.base_unit : "",
                          unit_cost: p ? p.purchase_cost : "0",
                        });
                      }}
                      className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm bg-white"
                    >
                      <option value="">Select...</option>
                      {products?.items.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-xs text-gray-500 mb-1">Unit</label>
                    <select
                      value={row.unit_name}
                      onChange={(e) => updateRow(row.key, { unit_name: e.target.value })}
                      className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm bg-white"
                      disabled={!product}
                    >
                      <option value="">—</option>
                      {unitOptions.map((o) => (
                        <option key={o.name} value={o.name}>
                          {o.name} {o.factor !== 1 && `(×${o.factor})`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-xs text-gray-500 mb-1">Quantity</label>
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      value={row.quantity}
                      onChange={(e) => updateRow(row.key, { quantity: e.target.value })}
                      className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-xs text-gray-500 mb-1">
                      Cost per {row.unit_name || "unit"} (₦)
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      min="0"
                      value={row.unit_cost}
                      onChange={(e) => updateRow(row.key, { unit_cost: e.target.value })}
                      className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
                    />
                  </div>

                  <div className="lg:col-span-2 flex items-end gap-2">
                    <div className="flex-1 text-right">
                      <div className="text-xs text-gray-500">Line total</div>
                      <div className="text-sm font-semibold text-gray-900">
                        {formatNaira(lineTotal)}
                      </div>
                    </div>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(row.key)}
                        className="text-red-500 hover:text-red-700 pb-1"
                        title="Remove"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            <Button type="button" variant="secondary" size="sm" onClick={addRow}>
              <Plus className="h-4 w-4" /> Add Item
            </Button>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="text-sm text-gray-600">
              Total: <span className="text-2xl font-bold text-gray-900 ml-2">{formatNaira(grandTotal)}</span>
            </div>
            <div className="flex gap-2">
              <Link to="/purchases">
                <Button type="button" variant="secondary">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" loading={createMut.isPending}>
                Save as Draft
              </Button>
            </div>
          </CardBody>
        </Card>
      </form>
    </div>
  );
}