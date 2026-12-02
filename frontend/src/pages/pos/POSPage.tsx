// frontend/src/pages/pos/POSPage.tsx
import { useMemo, useState } from "react";
import {
  Search, Plus, Minus, Trash2, ShoppingCart, X, User, Printer,
} from "lucide-react";

import { useToast } from "../../components/Toast";
import { useProducts } from "../../hooks/useProducts";
import { useCustomers } from "../../hooks/useCustomers";
import { useCreateSale } from "../../hooks/useSales";
import { useSettings } from "../../hooks/useSettings";
import { getErrorMessage } from "../../api/client";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Modal } from "../../components/Modal";
import { Card } from "../../components/Card";
import { ProductThumb } from "../../components/ProductThumb";
import { ReceiptContent } from "../../components/ReceiptContent";
import { formatNaira, formatQty } from "../../utils/format";
import type { Product } from "../../api/products";
import type { Sale } from "../../api/sales";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:5000";

interface CartLine {
  key: string;
  product: Product;
  unit_name: string;
  quantity: number;
  unit_price: number;
}

export function POSPage() {
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerId, setCustomerId] = useState<number | "">("");
  const [discount, setDiscount] = useState("0");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const { data: productsData } = useProducts({
    active_only: true,
    per_page: 100,
    q: search.trim() || undefined,
  });
  const { data: customersData } = useCustomers({ active_only: true, per_page: 100 });

  const walkin = customersData?.items.find((c) => c.is_walk_in);
  const currentCustomerId = customerId === "" ? walkin?.id ?? "" : customerId;

  const createMut = useCreateSale();

  const subtotal = useMemo(
    () => cart.reduce((sum, l) => sum + l.quantity * l.unit_price * unitFactor(l), 0),
    [cart]
  );
  const discountNum = parseFloat(discount) || 0;
  const total = Math.max(0, subtotal - discountNum);

  function unitFactor(l: CartLine): number {
    if (l.unit_name === l.product.base_unit) return 1;
    const u = l.product.units.find((x) => x.unit_name === l.unit_name);
    return u ? parseFloat(u.conversion_factor) : 1;
  }

  function addToCart(product: Product) {
    const exists = cart.find(
      (l) => l.product.id === product.id && l.unit_name === product.base_unit
    );
    if (exists) {
      setCart((prev) =>
        prev.map((l) =>
          l.key === exists.key ? { ...l, quantity: l.quantity + 1 } : l
        )
      );
    } else {
      setCart((prev) => [
        ...prev,
        {
          key: crypto.randomUUID(),
          product,
          unit_name: product.base_unit,
          quantity: 1,
          unit_price: parseFloat(product.selling_price),
        },
      ]);
    }
  }

  function updateQuantity(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) =>
          l.key === key ? { ...l, quantity: Math.max(0, l.quantity + delta) } : l
        )
        .filter((l) => l.quantity > 0)
    );
  }

  function removeLine(key: string) {
    setCart((prev) => prev.filter((l) => l.key !== key));
  }

  function changeUnit(key: string, newUnit: string) {
    setCart((prev) =>
      prev.map((l) => (l.key === key ? { ...l, unit_name: newUnit } : l))
    );
  }

  function clearCart() {
    if (cart.length === 0) return;
    if (confirm("Clear the cart?")) setCart([]);
  }

  async function submitSale(
    payments: { method: "CASH" | "BANK_TRANSFER" | "POS_CARD"; amount: string }[]
  ) {
    if (cart.length === 0) {
      toast("error", "Cart is empty");
      return;
    }
    if (currentCustomerId === "") {
      toast("error", "No customer selected");
      return;
    }

    try {
      const sale = await createMut.mutateAsync({
        customer_id: Number(currentCustomerId),
        discount: discountNum.toFixed(2),
        items: cart.map((l) => ({
          product_id: l.product.id,
          unit_name: l.unit_name,
          quantity: l.quantity.toFixed(3),
          unit_price: l.unit_price.toFixed(2),
        })),
        payments,
      });
      setLastSale(sale);
      setCart([]);
      setDiscount("0");
      setCustomerId("");
      setPaymentOpen(false);
      setReceiptOpen(true);
      toast("success", `Sale ${sale.reference} completed`);
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[calc(100vh-7rem)]">
      {/* LEFT: Product grid */}
      <div className="lg:col-span-2 flex flex-col gap-3 min-h-0">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products by name, SKU, or barcode..."
              className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
              autoFocus
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pr-1">
          {!productsData || productsData.items.length === 0 ? (
            <div className="text-center py-12 text-gray-500 text-sm">
              {search ? "No products match your search." : "No products in inventory."}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
              {productsData.items.map((p) => {
                const imgSrc = p.image_url ? `${API_URL}${p.image_url}` : null;
                const outOfStock = parseFloat(p.current_stock) <= 0;
                return (
                  <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    disabled={outOfStock}
                    className={`group rounded-lg border bg-white p-2 text-left transition
                      ${
                        outOfStock
                          ? "opacity-50 cursor-not-allowed border-gray-200"
                          : "border-gray-200 hover:border-brand-400 hover:shadow-md"
                      }`}
                  >
                    <div className="flex items-center gap-2">
                      <ProductThumb src={imgSrc} alt={p.name} size={36} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-gray-900 truncate">
                          {p.name}
                        </div>
                        <div className="text-xs text-gray-500">
                          {formatQty(p.current_stock)} {p.base_unit} left
                        </div>
                      </div>
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-sm font-semibold text-brand-700">
                        {formatNaira(p.selling_price)}
                      </span>
                      {outOfStock && (
                        <span className="text-[10px] text-red-600 font-medium">
                          OUT
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Cart */}
      <div className="flex flex-col gap-3 min-h-0">
        <Card className="flex-1 flex flex-col min-h-0">
          <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900 flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" /> Cart
              <span className="text-xs text-gray-500">({cart.length} items)</span>
            </h2>
            {cart.length > 0 && (
              <button onClick={clearCart} className="text-red-500 hover:text-red-700">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto">
            {cart.length === 0 ? (
              <div className="text-center py-10 text-gray-500 text-sm">
                Cart is empty. Click products to add.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {cart.map((l) => {
                  const lineTotal = l.quantity * l.unit_price * unitFactor(l);
                  const units = [
                    { name: l.product.base_unit, factor: 1 },
                    ...l.product.units.map((u) => ({
                      name: u.unit_name,
                      factor: parseFloat(u.conversion_factor),
                    })),
                  ];
                  return (
                    <div key={l.key} className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-gray-900 truncate">
                            {l.product.name}
                          </div>
                          <div className="text-xs text-gray-500">
                            {formatNaira(l.unit_price)} / {l.unit_name}
                          </div>
                        </div>
                        <button
                          onClick={() => removeLine(l.key)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <select
                          value={l.unit_name}
                          onChange={(e) => changeUnit(l.key, e.target.value)}
                          className="text-xs rounded border border-gray-300 px-1.5 py-1 bg-white"
                        >
                          {units.map((u) => (
                            <option key={u.name} value={u.name}>
                              {u.name}
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center border border-gray-300 rounded">
                          <button
                            onClick={() => updateQuantity(l.key, -1)}
                            className="px-1.5 py-1 text-gray-600 hover:bg-gray-100"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="px-2 text-sm font-medium">
                            {l.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(l.key, 1)}
                            className="px-1.5 py-1 text-gray-600 hover:bg-gray-100"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <div className="ml-auto text-sm font-semibold text-gray-900">
                          {formatNaira(lineTotal)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-gray-200 p-3 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Subtotal</span>
              <span className="font-medium">{formatNaira(subtotal)}</span>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600">Discount</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="flex-1 rounded border border-gray-300 px-2 py-1 text-sm"
              />
            </div>
            <div className="flex items-center justify-between text-base font-bold border-t pt-2">
              <span>Total</span>
              <span className="text-brand-700">{formatNaira(total)}</span>
            </div>
            <Button
              className="w-full"
              size="lg"
              onClick={() => setPaymentOpen(true)}
              disabled={cart.length === 0}
            >
              Checkout
            </Button>
          </div>
        </Card>

        <Card>
          <div className="p-3">
            <label className="block text-xs font-medium text-gray-500 mb-1 flex items-center gap-1">
              <User className="h-3 w-3" /> Customer
            </label>
            <select
              value={currentCustomerId}
              onChange={(e) =>
                setCustomerId(e.target.value === "" ? "" : Number(e.target.value))
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white"
            >
              {walkin && <option value={walkin.id}>Walk-in Customer</option>}
              {customersData?.items
                .filter((c) => !c.is_walk_in)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone && `(${c.phone})`}
                  </option>
                ))}
            </select>
          </div>
        </Card>
      </div>

      <PaymentModal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        total={total}
        onSubmit={submitSale}
        loading={createMut.isPending}
      />

      {lastSale && (
        <ReceiptModal
          open={receiptOpen}
          onClose={() => {
            setReceiptOpen(false);
            setLastSale(null);
          }}
          sale={lastSale}
        />
      )}
    </div>
  );
}

// ---------------- PaymentModal ----------------

function PaymentModal({
  open,
  onClose,
  total,
  onSubmit,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  total: number;
  onSubmit: (
    payments: { method: "CASH" | "BANK_TRANSFER" | "POS_CARD"; amount: string }[]
  ) => void;
  loading: boolean;
}) {
  const [cashAmount, setCashAmount] = useState(total.toFixed(2));
  const [cardAmount, setCardAmount] = useState("0.00");
  const [transferAmount, setTransferAmount] = useState("0.00");

  const cashNum = parseFloat(cashAmount) || 0;
  const cardNum = parseFloat(cardAmount) || 0;
  const transferNum = parseFloat(transferAmount) || 0;
  const paid = cashNum + cardNum + transferNum;
  const change = Math.max(0, paid - total);
  const creditDue = Math.max(0, total - paid);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const payments: { method: "CASH" | "BANK_TRANSFER" | "POS_CARD"; amount: string }[] = [];
    if (cashNum > 0) payments.push({ method: "CASH", amount: cashNum.toFixed(2) });
    if (cardNum > 0) payments.push({ method: "POS_CARD", amount: cardNum.toFixed(2) });
    if (transferNum > 0)
      payments.push({ method: "BANK_TRANSFER", amount: transferNum.toFixed(2) });
    onSubmit(payments);
  }

  return (
    <Modal open={open} onClose={onClose} title="Payment" size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-lg bg-gray-50 p-3 text-center">
          <div className="text-xs text-gray-500">Total Due</div>
          <div className="text-3xl font-bold text-brand-700">{formatNaira(total)}</div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <label className="w-28 text-sm text-gray-700">Cash</label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={cashAmount}
              onChange={(e) => setCashAmount(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="w-28 text-sm text-gray-700">POS Card</label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={cardAmount}
              onChange={(e) => setCardAmount(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="w-28 text-sm text-gray-700">Transfer</label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={transferAmount}
              onChange={(e) => setTransferAmount(e.target.value)}
            />
          </div>
        </div>

        <div className="rounded-lg bg-brand-50 p-3 space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-700">Total paid</span>
            <span className="font-semibold">{formatNaira(paid)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-700">Change</span>
            <span className="font-semibold text-green-700">{formatNaira(change)}</span>
          </div>
          {creditDue > 0 && (
            <div className="flex justify-between">
              <span className="text-gray-700">Credit Due</span>
              <span className="font-semibold text-red-700">
                {formatNaira(creditDue)}
              </span>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={loading}>
            Complete Sale
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------- ReceiptModal ----------------

function ReceiptModal({
  open,
  onClose,
  sale,
}: {
  open: boolean;
  onClose: () => void;
  sale: Sale;
}) {
  const { data: settings } = useSettings();
  const shopName = settings?.shop_name || "R.U General Enterprise";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Sale ${sale.reference} — ${shopName}`}
      size="xl"
    >
      <div className="space-y-3">
        <div className="rounded-lg border border-gray-200 overflow-hidden max-h-[60vh] overflow-y-auto">
          <ReceiptContent sale={sale} showPrintArea={true} />
        </div>
        <div className="flex gap-2 pt-2">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            New Sale
          </Button>
          <Button className="flex-1" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print Receipt
          </Button>
        </div>
      </div>
    </Modal>
  );
}