// frontend/src/components/LoadingSpinner.tsx
import { Loader2 } from "lucide-react";

export function LoadingSpinner({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-gray-500">
      <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
      <span className="text-sm">{label}</span>
    </div>
  );
}