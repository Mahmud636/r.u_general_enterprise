// frontend/src/components/ReceiptContent.tsx
import { useSettings } from "../hooks/useSettings";
import { useAuth } from "../context/AuthContext";
import { formatNaira, formatDateTime } from "../utils/format";
import type { Sale } from "../api/sales";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:5000";

/**
 * The actual printed receipt. Used by both SaleDetailPage (viewing past sale)
 * and POSPage (fresh sale). Has id="receipt-print" so print CSS applies.
 *
 * Set `showPrintArea` to true when this should be the target of window.print().
 */
export function ReceiptContent({
  sale,
  showPrintArea = true,
}: {
  sale: Sale;
  showPrintArea?: boolean;
}) {
  const { data: settings } = useSettings();
  const { user } = useAuth();

  const logoUrl = settings?.logo_url ? `${API_URL}${settings.logo_url}` : null;
  const shopName = settings?.shop_name || "R.U General Enterprise";
  const taxRate = settings?.tax_enabled ? parseFloat(settings.tax_rate) : 0;
  const taxAmount =
    taxRate > 0
      ? (parseFloat(sale.total) * taxRate) / (100 + taxRate)
      : 0;
  const balanceDue = parseFloat(sale.total) - parseFloat(sale.amount_paid);

  return (
    <div
      id={showPrintArea ? "receipt-print" : undefined}
      className="bg-white p-6"
    >
      {/* Shop header */}
      <div className="flex items-start justify-between pb-4 border-b-2 border-gray-300">
        <div className="flex items-start gap-3">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={shopName}
              className="h-16 w-16 rounded-lg object-contain"
            />
          ) : (
            <div className="h-16 w-16 rounded-lg bg-gray-100 flex items-center justify-center">
              <span className="text-2xl font-bold text-gray-400">
                {shopName.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
          <div>
            <h2 className="text-lg font-bold text-gray-900">{shopName}</h2>
            {settings?.address && (
              <p className="text-xs text-gray-600 max-w-xs">
                {settings.address}
              </p>
            )}
            <p className="text-xs text-gray-600">
              {[settings?.phone, settings?.email].filter(Boolean).join(" • ")}
            </p>
          </div>
        </div>
        <div className="text-right text-xs text-gray-600">
          <div className="font-mono text-sm font-semibold text-gray-900">
            {sale.reference}
          </div>
          <div>{formatDateTime(sale.created_at)}</div>
          <div className="mt-1 text-xs">
            Status: <strong>{sale.status}</strong>
          </div>
        </div>
      </div>

      {/* Customer + Cashier */}
      <div className="grid grid-cols-2 gap-4 py-3 text-xs text-gray-700 border-b border-gray-200">
        <div>
          <div className="text-gray-500 uppercase text-[10px] tracking-wide mb-0.5">
            Customer
          </div>
          <div className="font-medium">
            {sale.customer_name || "Walk-in Customer"}
          </div>
        </div>
        <div className="text-right">
          <div className="text-gray-500 uppercase text-[10px] tracking-wide mb-0.5">
            Cashier
          </div>
          <div className="font-medium">
            {user?.full_name || user?.username || "—"}
          </div>
        </div>
      </div>

      {/* Items */}
      <table className="w-full text-xs mt-3">
        <thead>
          <tr className="border-b border-gray-300">
            <th className="text-left py-2 font-semibold text-gray-700">Item</th>
            <th className="text-center py-2 font-semibold text-gray-700">Qty</th>
            <th className="text-right py-2 font-semibold text-gray-700">Price</th>
            <th className="text-right py-2 font-semibold text-gray-700">Total</th>
          </tr>
        </thead>
        <tbody>
          {sale.items?.map((item) => (
            <tr key={item.id} className="border-b border-gray-100">
              <td className="py-2">
                <div className="font-medium text-gray-900">{item.product_name}</div>
                <div className="text-[10px] text-gray-500">{item.unit_name}</div>
              </td>
              <td className="text-center py-2">{item.quantity}</td>
              <td className="text-right py-2">{formatNaira(item.unit_price)}</td>
              <td className="text-right py-2 font-medium">
                {formatNaira(item.line_total)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="mt-4 flex justify-end">
        <div className="w-64 space-y-1 text-xs">
          <div className="flex justify-between text-gray-600">
            <span>Subtotal</span>
            <span>{formatNaira(sale.subtotal)}</span>
          </div>
          {parseFloat(sale.discount) > 0 && (
            <div className="flex justify-between text-gray-600">
              <span>Discount</span>
              <span>-{formatNaira(sale.discount)}</span>
            </div>
          )}
          {taxRate > 0 && (
            <div className="flex justify-between text-gray-600">
              <span>
                {settings?.tax_name} ({taxRate}%)
              </span>
              <span>{formatNaira(taxAmount.toFixed(2))}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-sm border-t pt-1">
            <span>Total</span>
            <span>{formatNaira(sale.total)}</span>
          </div>
          <div className="flex justify-between text-gray-600">
            <span>Amount Paid</span>
            <span>{formatNaira(sale.amount_paid)}</span>
          </div>
          {balanceDue > 0.01 && (
            <div className="flex justify-between text-red-600 font-medium">
              <span>Balance Due</span>
              <span>{formatNaira(balanceDue.toFixed(2))}</span>
            </div>
          )}
        </div>
      </div>

      {/* Payments */}
      {sale.payments && sale.payments.length > 0 && (
        <div className="mt-4 pt-3 border-t border-gray-200 text-xs">
          <div className="text-gray-500 uppercase text-[10px] tracking-wide mb-1">
            Payment Method
          </div>
          {sale.payments.map((p) => (
            <div key={p.id} className="flex justify-between text-gray-700">
              <span>{p.method.replace("_", " ")}</span>
              <span>{formatNaira(p.amount)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="mt-6 pt-3 border-t border-gray-200 text-center text-xs text-gray-600">
        {settings?.receipt_footer || "Thank you for your business!"}
      </div>
    </div>
  );
}