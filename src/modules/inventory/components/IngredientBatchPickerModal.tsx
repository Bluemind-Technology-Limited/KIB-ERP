import { DetailsModal } from '../../../components/ui/DetailsModal';
import { formatNumber, formatQty } from '../../../lib/format';

export interface ReleaseIngredientItem {
  id: string;
  materialId: string;
  name: string;
  sku: string;
  projectedQuantity: number;
  releasedQuantity: number;
  batchLotId: string;
  batchNumber: string;
  unit: string;
}

export interface IngredientBatchOption {
  id: string;
  batchNumber: string;
  quantity: number;
  warehouseName: string;
  expiryDate?: string;
}

export interface IngredientBatchPickerModalProps {
  open: boolean;
  ingredient: ReleaseIngredientItem | null;
  batches: IngredientBatchOption[];
  loading: boolean;
  onPick: (batch: IngredientBatchOption) => void;
  onClose: () => void;
}

export function IngredientBatchPickerModal({
  open,
  ingredient,
  batches,
  loading,
  onPick,
  onClose,
}: IngredientBatchPickerModalProps) {
  if (!open || !ingredient) return null;

  return (
    <DetailsModal
      open={open}
      onClose={onClose}
      title="Pick from Inventory"
      subtitle={`${ingredient.name} (${ingredient.sku})`}
      size="xl"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-full border border-line bg-surface text-xs font-semibold text-ink hover:bg-surface-2 transition-colors cursor-pointer"
        >
          Cancel
        </button>
      }
    >
      <div className="rounded-xl border border-line bg-surface-2/60 px-4 py-3 flex items-center justify-between text-xs">
        <span className="text-ink-muted font-medium">Quantity Needed:</span>
        <span className="tabular-nums font-bold text-ink-2">
          {formatQty(ingredient.projectedQuantity, ingredient.unit, 2)}
        </span>
      </div>

      <div className="rounded-xl border border-line bg-surface overflow-hidden">
        <div className="bg-surface-2/60 border-b border-line px-4 py-2.5 flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
            Available Stock Batches
          </span>
          <span className="text-[10px] font-semibold text-ink-faint">
            {formatNumber(batches.length)} batches found
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-surface-2/30 text-[9px] uppercase tracking-wider text-ink-faint">
                <th className="px-4 py-2.5 font-semibold">Batch Number</th>
                <th className="px-4 py-2.5 font-semibold">Warehouse</th>
                <th className="px-4 py-2.5 font-semibold text-right">Available</th>
                <th className="px-4 py-2.5 font-semibold">Expiry</th>
                <th className="px-4 py-2.5 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-ink-faint italic">
                    Loading inventory…
                  </td>
                </tr>
              ) : batches.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-rose-500 italic">
                    No stock found for this material. Receive goods first.
                  </td>
                </tr>
              ) : (
                batches.map((batch) => (
                  <tr key={batch.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="px-4 py-2.5 tabular-nums font-bold text-ink-2">
                      {batch.batchNumber}
                    </td>
                    <td className="px-4 py-2.5 text-ink-muted">{batch.warehouseName}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-bold text-emerald-600 dark:text-emerald-300">
                      {formatNumber(batch.quantity, 2)}
                    </td>
                    <td className="px-4 py-2.5 text-ink-faint">
                      {batch.expiryDate ? new Date(batch.expiryDate).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onPick(batch)}
                        className="rounded-full bg-indigo-600 text-white text-[10px] font-bold hover:bg-indigo-700 transition-colors cursor-pointer"
                      >
                        Pick
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DetailsModal>
  );
}
