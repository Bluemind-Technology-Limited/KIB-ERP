import { DetailsModal } from '../../../components/ui/DetailsModal';
import { formatNumber } from '../../../lib/format';

export interface StockRow {
  materialId: string;
  materialName: string;
  sku: string;
  unitOfMeasure: string;
  batchLotId: string | null;
  batchNumber: string | null;
  lotCode?: string | null;
  batchStatus?: string | null;
  manufacturingDate?: string | null;
  expiryDate?: string | null;
  warehouseId: string;
  warehouseName: string;
  binId: string | null;
  quantity: number;
  minQuantity?: number | null;
}

export interface MaterialGroup {
  materialId: string;
  materialName: string;
  sku: string;
  unitOfMeasure: string;
  minQuantity: number;
  totalQuantity: number;
  sets: StockRow[];
  warehouseCount: number;
  earliestExpiry: string | null;
}

export interface MaterialSetsModalProps {
  group: MaterialGroup | null;
  onClose: () => void;
  onSelectSet: (set: StockRow) => void;
}

export function MaterialSetsModal({
  group,
  onClose,
  onSelectSet,
}: MaterialSetsModalProps) {
  if (!group) return null;

  return (
    <DetailsModal
      open={Boolean(group)}
      onClose={onClose}
      title={group.materialName}
      subtitle={<span>Material stock · <span className="tabular-nums">{group.sku}</span></span>}
      size="2xl"
    >
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface-2/60 px-3 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Total qty</p>
          <p className="mt-0.5 text-sm font-bold tabular-nums text-ink">
            {formatNumber(group.totalQuantity)} × {group.unitOfMeasure}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface-2/60 px-3 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Sets</p>
          <p className="mt-0.5 text-sm font-bold text-ink">{formatNumber(group.sets.length)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface-2/60 px-3 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Warehouses</p>
          <p className="mt-0.5 text-sm font-bold text-ink">{formatNumber(group.warehouseCount)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface-2/60 px-3 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Min qty</p>
          <p className="mt-0.5 text-sm font-bold text-ink">{formatNumber(group.minQuantity)}</p>
        </div>
      </div>

      {group.sets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-xs text-ink-faint">
          No stock sets recorded for this material yet.
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left">
              <thead className="bg-surface-2/60 border-b border-line">
                <tr className="text-[9px] uppercase tracking-wider text-ink-faint">
                  <th className="px-3.5 py-2.5 font-semibold">Set / batch</th>
                  <th className="px-3.5 py-2.5 font-semibold">Warehouse</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Quantity</th>
                  <th className="px-3.5 py-2.5 font-semibold">Expiry</th>
                  <th className="px-3.5 py-2.5 font-semibold">Status</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {group.sets.map((set) => (
                  <tr
                    key={`${set.batchLotId ?? 'none'}-${set.warehouseId}-${set.binId ?? 'bin'}`}
                    className="hover:bg-surface-2/40 transition-colors"
                  >
                    <td className="px-3.5 py-2.5">
                      <p className="tabular-nums text-[11px] font-semibold text-ink-2">
                        {set.lotCode ?? set.batchNumber ?? 'No lot'}
                      </p>
                      {set.lotCode && set.batchNumber && set.lotCode !== set.batchNumber && (
                        <p className="tabular-nums text-[9px] text-ink-faint">{set.batchNumber}</p>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-xs text-ink-muted">{set.warehouseName}</td>
                    <td className="px-3.5 py-2.5 text-right text-xs font-bold tabular-nums text-ink">
                      {formatNumber(set.quantity)}
                    </td>
                    <td className="px-3.5 py-2.5 text-[11px] text-ink-muted">
                      {set.expiryDate ? new Date(set.expiryDate).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="rounded-full inline-flex items-center justify-center px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap bg-slate-600 text-white">
                        {set.batchStatus ?? '—'}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectSet(set)}
                        className="rounded-full border border-line bg-surface px-3 text-[10px] font-semibold text-ink-muted hover:bg-surface-2 hover:text-ink transition-colors cursor-pointer"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DetailsModal>
  );
}
