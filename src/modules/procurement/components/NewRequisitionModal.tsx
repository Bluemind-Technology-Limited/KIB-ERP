import { FilePlus2, Plus } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';

interface NewRequisitionModalProps {
  open: boolean;
  error: string | null;
  reqItems: { materialId: string; quantity: string; unitOfMeasure: string }[];
  setReqItems: (items: { materialId: string; quantity: string; unitOfMeasure: string }[]) => void;
  reqNotes: string;
  setReqNotes: (notes: string) => void;
  materials: any[];
  suppliersFor: (materialId: string) => any[];
  emptyItem: () => { materialId: string; quantity: string; unitOfMeasure: string };
  SupplierList: React.ComponentType<{ suppliers: any[] }>;
  PackQuantityPreview: React.ComponentType<{ quantity: string; unit: string }>;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function NewRequisitionModal({
  open,
  error,
  reqItems,
  setReqItems,
  reqNotes,
  setReqNotes,
  materials,
  suppliersFor,
  emptyItem,
  SupplierList,
  PackQuantityPreview,
  onClose,
  onSubmit,
}: NewRequisitionModalProps) {
  if (!open) return null;

  return (
    <Modal onClose={onClose}>
      <form onSubmit={onSubmit} className="bg-surface rounded-xl w-full max-w-md p-5 space-y-4 max-h-[85vh] overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-ink">
            <FilePlus2 className="w-4 h-4 text-[#EA4335]" />
            <h3 className="text-sm font-bold">New Requisition</h3>
          </div>
          <button type="button" onClick={onClose} className="text-ink-faint hover:text-ink-muted">✕</button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">{error}</div>
        )}

        <div className="space-y-2">
          {reqItems.map((item, idx) => (
            <div key={idx} className="rounded-lg border border-line bg-surface-2/40 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-ink-muted">Item {idx + 1}</span>
                {reqItems.length > 1 && (
                  <button type="button" onClick={() => setReqItems(reqItems.filter((_, i) => i !== idx))} className="text-ink-faint hover:text-rose-500 p-0.5">✕</button>
                )}
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Material *</label>
                <select
                  value={item.materialId}
                  onChange={(e) => setReqItems(reqItems.map((r, i) => i === idx ? { ...r, materialId: e.target.value, unitOfMeasure: materials.find((m) => m.id === e.target.value)?.unitOfMeasure || '' } : r))}
                  className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs focus:outline-none focus:border-[#EA4335]"
                >
                  <option value="">Select material…</option>
                  {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.sku})</option>)}
                </select>
              </div>
              {item.materialId && (
                <div className="rounded-md border border-line bg-surface px-2.5 py-2">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint mb-1">Supplier</p>
                  <SupplierList suppliers={suppliersFor(item.materialId)} />
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Quantity *</label>
                  <input value={item.quantity} onChange={(e) => setReqItems(reqItems.map((r, i) => i === idx ? { ...r, quantity: e.target.value } : r))} placeholder="e.g. 10" type="number" min="0.0001" step="any" className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs focus:outline-none focus:border-[#EA4335]" />
                  <PackQuantityPreview quantity={item.quantity} unit={item.unitOfMeasure} />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Unit</label>
                  <input value={item.unitOfMeasure} readOnly placeholder="UoM" className="h-9 w-full rounded-lg border border-line px-2 text-xs bg-surface-2" />
                </div>
              </div>
            </div>
          ))}

          <button type="button" onClick={() => setReqItems([...reqItems, emptyItem()])} className="w-full h-10 rounded-lg border-2 border-dashed border-line hover:border-[#EA4335]/50 hover:bg-rose-50/30 text-xs font-bold text-ink-faint hover:text-[#EA4335] transition-colors flex items-center justify-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add Item
          </button>

          <div className="space-y-1">
            <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Notes</label>
            <textarea value={reqNotes} onChange={(e) => setReqNotes(e.target.value)} rows={3} placeholder="Reason, urgency, etc." className="w-full rounded-lg border border-line px-3 py-2 text-xs focus:outline-none focus:border-[#EA4335] resize-none" />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg border border-line text-xs font-semibold text-ink-muted">Cancel</button>
          <button type="submit" className="btn-3d px-4 h-9">
            <span className="text-white text-xs font-semibold whitespace-nowrap">Create (Draft)</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}

