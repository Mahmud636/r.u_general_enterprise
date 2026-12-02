// frontend/src/components/StockAdjustmentModal.tsx
import { useState } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { Input } from "./Input";
import { Select } from "./Select";
import { useToast } from "./Toast";
import { useCreateAdjustment } from "../hooks/useStock";
import { getErrorMessage } from "../api/client";
import { formatQty } from "../utils/format";
import type { StockOverviewItem } from "../api/stock";

type MovementChoice = "DAMAGE_OUT" | "EXPIRY_OUT" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT";

export function StockAdjustmentModal({
  open,
  onClose,
  product,
}: {
  open: boolean;
  onClose: () => void;
  product: StockOverviewItem;
}) {
  const { toast } = useToast();
  const createMut = useCreateAdjustment();

  const [movementType, setMovementType] = useState<MovementChoice>("ADJUSTMENT_IN");
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!notes.trim()) {
      toast("error", "Please add a reason for the adjustment.");
      return;
    }
    try {
      await createMut.mutateAsync({
        product_id: product.product_id,
        movement_type: movementType,
        quantity,
        notes,
      });
      toast("success", "Stock adjusted");
      onClose();
    } catch (err) {
      toast("error", getErrorMessage(err));
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Stock Adjustment">
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-lg bg-gray-50 p-3 text-sm">
          <div className="font-medium text-gray-900">{product.name}</div>
          <div className="text-gray-600">
            Current stock: <strong>{formatQty(product.current_stock)} {product.base_unit}</strong>
          </div>
        </div>

        <Select
          label="Adjustment Type *"
          value={movementType}
          onChange={(e) => setMovementType(e.target.value as MovementChoice)}
        >
          <option value="ADJUSTMENT_IN">Add Stock (Correction)</option>
          <option value="ADJUSTMENT_OUT">Remove Stock (Correction)</option>
          <option value="DAMAGE_OUT">Damaged Goods</option>
          <option value="EXPIRY_OUT">Expired Goods</option>
        </Select>

        <Input
          label={`Quantity (${product.base_unit}) *`}
          type="number"
          step="0.001"
          min="0.001"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
        />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Reason / Notes *
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            required
            className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:border-brand-500 focus:ring-brand-200"
            placeholder="e.g. Broken in transit, expired 20/11, found extra in storage..."
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={createMut.isPending}>
            Apply Adjustment
          </Button>
        </div>
      </form>
    </Modal>
  );
}