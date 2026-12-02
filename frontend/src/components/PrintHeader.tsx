// frontend/src/components/PrintHeader.tsx
import { useSettings } from "../hooks/useSettings";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:5000";

export function PrintHeader({
  title,
  period,
}: {
  title: string;
  period?: string;
}) {
  const { data: settings } = useSettings();
  const logoUrl = settings?.logo_url ? `${API_URL}${settings.logo_url}` : null;
  const shopName = settings?.shop_name || "R.U General Enterprise";

  return (
    <div className="hidden print:block mb-6 pb-4 border-b-2 border-gray-400">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={shopName}
              className="h-16 w-16 rounded object-contain"
            />
          ) : (
            <div className="h-16 w-16 rounded bg-gray-100 flex items-center justify-center">
              <span className="text-2xl font-bold text-gray-400">
                {shopName.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
          <div>
            <h2 className="text-lg font-bold text-gray-900">{shopName}</h2>
            {settings?.address && (
              <p className="text-xs text-gray-700 max-w-md">{settings.address}</p>
            )}
            <p className="text-xs text-gray-600">
              {[settings?.phone, settings?.email].filter(Boolean).join(" • ")}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <h1 className="text-xl font-bold text-gray-900">{title}</h1>
          {period && <p className="text-sm text-gray-700">{period}</p>}
          <p className="text-xs text-gray-500 mt-1">
            Printed: {new Date().toLocaleString("en-NG")}
          </p>
        </div>
      </div>
    </div>
  );
}