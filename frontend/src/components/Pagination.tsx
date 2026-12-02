// frontend/src/components/Pagination.tsx
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./Button";

export function Pagination({
  page,
  pages,
  total,
  perPage,
  onPageChange,
}: {
  page: number;
  pages: number;
  total: number;
  perPage: number;
  onPageChange: (p: number) => void;
}) {
  if (pages <= 1) {
    return (
      <div className="text-xs text-gray-500">
        {total} {total === 1 ? "item" : "items"}
      </div>
    );
  }
  const start = (page - 1) * perPage + 1;
  const end = Math.min(page * perPage, total);
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <div className="text-xs text-gray-500">
        Showing {start}–{end} of {total}
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          <ChevronLeft className="h-4 w-4" /> Prev
        </Button>
        <span className="text-sm text-gray-700">
          Page {page} of {pages}
        </span>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pages}
        >
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}