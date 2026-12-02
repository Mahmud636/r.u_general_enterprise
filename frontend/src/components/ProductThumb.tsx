// frontend/src/components/ProductThumb.tsx
import { Package } from "lucide-react";

export function ProductThumb({
  src,
  alt,
  size = 40,
}: {
  src: string | null;
  alt: string;
  size?: number;
}) {
  const style = { width: size, height: size };
  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        style={style}
        className="rounded-lg object-cover border border-gray-200 bg-gray-50"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = "none";
        }}
      />
    );
  }
  return (
    <div
      style={style}
      className="rounded-lg bg-gray-100 flex items-center justify-center border border-gray-200"
    >
      <Package className="h-5 w-5 text-gray-400" />
    </div>
  );
}