import { Boxes } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';

interface ConsignmentDistributionModalProps {
  consignment: any;
  distributions: { binId?: string; quantity?: string }[];
  setDistributions: React.Dispatch<React.SetStateAction<any[]>>;
  warehouseBins: any[];
  saving: boolean;
  formatQty: (qty: number, uom?: string) => string;
  formatNumber: (n: number, decimals?: number) => string;
  PackQuantityPreview: React.ComponentType<{ quantity?: string; unit?: string }>;
  onClose: () => void;
  onSubmit: () => void;
}

export function ConsignmentDistributionModal({
  consignment,
  distributions,
  setDistributions,
  warehouseBins,
  saving,
  formatQty,
  formatNumber,
  PackQuantityPreview,
  onClose,
  onSubmit,
}: ConsignmentDistributionModalProps) {
  if (!consignment) return null;

  return (
    <Modal onClose={onClose}>
      <div className="bg-surface rounded-xl w-full max-w-lg p-5 space-y-4 max-h-[85vh] overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Boxes className="w-4 h-4 text-[#00B4D8]" />
            <h3 className="text-sm font-bold text-ink">Distribute to Bins</h3>
          </div>
          <button type="button" onClick={onClose} className="text-ink-faint hover:text-ink-muted">✕</button>
        </div>

        <div className="space-y-3">
          {consignment.items
            .filter((item: any) => item.quantity > item.distributedQty)
            .map((item: any, idx: number) => (
              <div key={item.id} className="rounded-lg border border-line p-3 space-y-2">
                <p className="text-[11px] font-bold text-ink-2">{item.material.name}</p>
                <p className="text-[10px] text-ink-faint">
                  Remaining: <b>{formatQty(item.quantity - item.distributedQty, item.unitOfMeasure)}</b>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Bin *</label>
                    <select
                      value={distributions[idx]?.binId || ''}
                      onChange={(e) => setDistributions((prev) => [...prev.slice(0, idx), { ...prev[idx], binId: e.target.value }, ...prev.slice(idx + 1)])}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs focus:outline-none focus:border-[#00B4D8]"
                    >
                      <option value="">Select bin…</option>
                      {warehouseBins
                        .filter((b) => b.warehouseId === consignment.warehouse.id)
                        .map((b) => (
                          <option key={b.id} value={b.id}>{b.binCode}</option>
                        ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Qty *</label>
                    <input
                      type="number"
                      min="0.0001"
                      step="0.0001"
                      value={distributions[idx]?.quantity || ''}
                      onChange={(e) => setDistributions((prev) => [...prev.slice(0, idx), { ...prev[idx], quantity: e.target.value }, ...prev.slice(idx + 1)])}
                      placeholder={formatNumber(item.quantity - item.distributedQty, 2)}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs focus:outline-none focus:border-[#00B4D8]"
                    />
                    <PackQuantityPreview quantity={distributions[idx]?.quantity} unit={item.unitOfMeasure} />
                  </div>
                </div>
              </div>
            ))}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg border border-line text-xs font-semibold text-ink-muted">Cancel</button>
          <button type="button" onClick={onSubmit} disabled={saving} className="btn-3d px-4 h-9">
            <span className="text-white text-xs font-semibold">{saving ? 'Distributing…' : 'Distribute'}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}

