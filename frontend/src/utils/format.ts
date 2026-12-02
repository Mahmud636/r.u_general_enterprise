// frontend/src/utils/format.ts

/** Format a number or numeric string as Nigerian Naira: ₦15,000.00 */
export function formatNaira(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "₦0.00";
  const n = typeof value === "string" ? parseFloat(value) : value;
  if (Number.isNaN(n)) return "₦0.00";
  return (
    "₦" +
    n.toLocaleString("en-NG", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

/** Format a stock quantity (keeps up to 3 decimals, trims trailing zeros) */
export function formatQty(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "0";
  const n = typeof value === "string" ? parseFloat(value) : value;
  if (Number.isNaN(n)) return "0";
  return n.toLocaleString("en-NG", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
}

/** Format an ISO date string as DD/MM/YYYY */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/** Format an ISO date string as DD/MM/YYYY HH:MM */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return (
    formatDate(iso) +
    " " +
    String(d.getHours()).padStart(2, "0") +
    ":" +
    String(d.getMinutes()).padStart(2, "0")
  );
}