import { EmptyState } from '../../../components/ui/EmptyState';
import { Modal } from '../../../components/ui/Modal';
import { Skeleton } from '../../../components/ui/Skeleton';

interface WarehouseStockModalProps {
  warehouse: { name: string; code: string; address?: string | null } | null;
  stock: any[];
  loading: boolean;
  formatQty: (qty: number, uom?: string) => string;
  onClose: () => void;
}

export function WarehouseStockModal({
  warehouse,
  stock,
  loading,
  formatQty,
  onClose,
}: WarehouseStockModalProps) {
  if (!warehouse) return null;

  return (
    <Modal onClose={onClose}>
      <div className="bg-surface rounded-xl w-full max-w-2xl p-5 space-y-4 max-h-[85vh] overflow-y-auto overscroll-contain">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <div>
              <h3 className="text-sm font-bold text-ink leading-none">{warehouse.name}</h3>
              <p
                title={`${warehouse.code}${warehouse.address ? ` · ${warehouse.address}` : ''}`}
                className="text-[10px] text-ink-faint mt-1 max-w-[360px] truncate"
              >
                <span className="font-mono">{warehouse.code}</span>
                {warehouse.address ? ` · ${warehouse.address}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-faint hover:text-ink-muted"
          >
            ✕
          </button>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Materials in store</span>
          <span className="text-[10px] text-ink-muted">
            {new Set(stock.map((r) => r.materialId)).size} material(s) · {stock.length} line(s)
          </span>
        </div>

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full rounded-lg" />
            ))}
          </div>
        ) : stock.length === 0 ? (
          <EmptyState title="No stock in this warehouse." hint="Received goods will show up here once they hit the ledger." />
        ) : (
          <div className="rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-2">
                <tr>
                  <th className="px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-ink-faint">Material</th>
                  <th className="px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-ink-faint">Batch</th>
                  <th className="px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-ink-faint">Expiry</th>
                  <th className="px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-ink-faint text-right">Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {stock.map((row, i) => (
                  <tr key={`${row.materialId}-${row.batchLotId ?? 'none'}-${row.binId ?? 'none'}-${i}`} className="hover:bg-surface-2/60">
                    <td className="px-3 py-2">
                      <p title={row.materialName} className="text-[11px] font-semibold text-ink leading-none max-w-[180px] truncate">{row.materialName}</p>
                      <p title={row.sku} className="text-[9px] font-mono text-ink-faint mt-1 max-w-[180px] truncate">{row.sku}</p>
                    </td>
                    <td className="px-3 py-2 text-[10px] font-mono text-ink-muted">{row.batchNumber || '—'}</td>
                    <td className="px-3 py-2 text-[10px] text-ink-muted">
                      {row.expiryDate ? new Date(row.expiryDate).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <span className="text-[11px] font-bold text-ink">{formatQty(row.quantity, row.unitOfMeasure)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  );
}
