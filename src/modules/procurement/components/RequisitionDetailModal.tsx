import { Loader2, Pencil, Plus, Send, Trash2 } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';

interface RequisitionDetailModalProps {
  detailLoading: boolean;
  selected: any;
  mode: 'view' | 'edit';
  error: string | null;
  editItems?: any[];
  editNotes?: string;
  setEditNotes?: (notes: string) => void;
  setDirty?: (dirty: boolean) => void;
  dirty?: boolean;
  savingEdit?: boolean;
  reqStatusBadge: Record<string, string>;
  materials: any[];
  materialFor: (id: string) => any;
  suppliersFor?: (id: string) => any[];
  formatQty: (qty: number, uom?: string) => string;
  SupplierList: React.ComponentType<{ suppliers: any[] }>;
  PackQuantityPreview: React.ComponentType<{ quantity: string; unit: string }>;
  onClose: () => void;
  onStartEdit: () => void;
  onSubmitSelected: () => void;
  onCancelEdit: () => void;
  onSaveDraft: () => void;
  onAddEditItem?: () => void;
  onRemoveEditItem?: (idx: number) => void;
  onUpdateEditItem?: (idx: number, patch: any) => void;
  onSelectEditMaterial?: (idx: number, materialId: string) => void;
}

export function RequisitionDetailModal({
  detailLoading,
  selected,
  mode,
  error,
  editItems = [],
  editNotes = '',
  setEditNotes,
  setDirty,
  dirty = false,
  savingEdit = false,
  reqStatusBadge,
  materials,
  materialFor,
  formatQty,
  SupplierList,
  PackQuantityPreview,
  onClose,
  onStartEdit,
  onSubmitSelected,
  onCancelEdit,
  onSaveDraft,
  onAddEditItem,
  onRemoveEditItem,
  onUpdateEditItem,
  onSelectEditMaterial,
}: RequisitionDetailModalProps) {
  if (!detailLoading && !selected) return null;

  return (
    <Modal onClose={onClose}>
      <div className="bg-surface rounded-xl w-full max-w-2xl p-5 space-y-4 max-h-[85vh] overflow-y-auto overscroll-contain">
        {detailLoading || !selected ? (
          <div className="flex items-center justify-center py-12 text-ink-faint">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-ink">{selected.number}</h3>
                  <span className={`rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider  ${reqStatusBadge[selected.status] ?? reqStatusBadge.DRAFT}`}>
                    {selected.status}
                  </span>
                </div>
                <p className="text-[10px] text-ink-faint mt-1">
                  Requested by {selected.requestedBy?.fullName ?? '—'}
                  {selected.createdAt ? ` · ${new Date(selected.createdAt).toLocaleString()}` : ''}
                </p>
              </div>
              <button type="button" onClick={onClose} className="text-ink-faint hover:text-ink-muted">✕</button>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">{error}</div>
            )}

            {mode === 'view' ? (
              <>
                <div className="space-y-2">
                  {selected.items.map((item: any) => {
                    const material = item.material ?? materialFor(item.materialId);
                    return (
                      <div key={item.id} className="rounded-lg border border-line bg-surface-2/40 p-3 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-bold text-ink">{material?.name ?? item.materialId}</p>
                            <p className="text-[9px] font-mono text-ink-faint">{material?.sku ?? ''}</p>
                          </div>
                          <p className="text-xs font-semibold text-ink whitespace-nowrap">
                            {formatQty(item.quantity, item.unitOfMeasure)}
                          </p>
                        </div>
                        <div className="rounded-md border border-line bg-surface px-2.5 py-2">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint mb-1">Supplier</p>
                          <SupplierList suppliers={material?.suppliers?.map((s: any) => s.supplier) ?? []} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {selected.notes && (
                  <div className="rounded-lg border border-line bg-surface-2/40 p-3">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint mb-1">Notes</p>
                    <p className="text-[11px] text-ink-muted whitespace-pre-wrap">{selected.notes}</p>
                  </div>
                )}

                {selected.purchaseOrders && selected.purchaseOrders.length > 0 && (
                  <p className="text-[10px] text-ink-faint">
                    Purchase orders: {selected.purchaseOrders.map((p: any) => p.number).join(', ')}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg border border-line text-xs font-semibold text-ink-muted hover:bg-surface-2">
                    Close
                  </button>
                  {selected.status === 'DRAFT' && (
                    <>
                      <button type="button" onClick={onStartEdit} className="h-9 px-4 rounded-lg border border-line text-xs font-semibold text-ink-muted hover:bg-surface-2 flex items-center gap-1">
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                      <button type="button" onClick={onSubmitSelected} className="h-9 px-4 rounded-lg border border-sky-200 text-sky-600 text-xs font-semibold hover:bg-sky-50 flex items-center gap-1 dark:border-sky-500/30 dark:text-sky-300 dark:hover:bg-sky-500/10">
                        <Send className="w-3 h-3" /> Submit
                      </button>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  {editItems.map((item: any, idx: number) => (
                    <div key={idx} className="rounded-lg border border-line bg-surface-2/40 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-ink-muted">Item {idx + 1}</span>
                        {editItems.length > 1 && onRemoveEditItem && (
                          <button type="button" onClick={() => onRemoveEditItem(idx)} className="text-ink-faint hover:text-rose-500 p-0.5">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Material *</label>
                        <select
                          value={item.materialId}
                          onChange={(e) => onSelectEditMaterial?.(idx, e.target.value)}
                          className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs focus:outline-none focus:border-[#EA4335]"
                        >
                          <option value="">Select material…</option>
                          {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.sku})</option>)}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Quantity *</label>
                          <input
                            value={item.quantity}
                            onChange={(e) => onUpdateEditItem?.(idx, { quantity: e.target.value })}
                            placeholder="e.g. 10"
                            type="number"
                            min="0.0001"
                            step="any"
                            className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs focus:outline-none focus:border-[#EA4335]"
                          />
                          <PackQuantityPreview quantity={item.quantity} unit={item.unitOfMeasure} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Unit</label>
                          <input value={item.unitOfMeasure} readOnly placeholder="UoM" className="h-9 w-full rounded-lg border border-line px-2 text-xs bg-surface-2" />
                        </div>
                      </div>
                    </div>
                  ))}

                  {onAddEditItem && (
                    <button
                      type="button"
                      onClick={onAddEditItem}
                      className="w-full h-10 rounded-lg border-2 border-dashed border-line hover:border-[#EA4335]/50 hover:bg-rose-50/30 text-xs font-bold text-ink-faint hover:text-[#EA4335] transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Item
                    </button>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Notes</label>
                  <textarea
                    value={editNotes}
                    onChange={(e) => {
                      setEditNotes?.(e.target.value);
                      setDirty?.(true);
                    }}
                    rows={3}
                    placeholder="Reason, urgency, etc."
                    className="w-full rounded-lg border border-line px-3 py-2 text-xs focus:outline-none focus:border-[#EA4335] resize-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={onCancelEdit} className="h-9 px-4 rounded-lg border border-line text-xs font-semibold text-ink-muted hover:bg-surface-2">
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={onSaveDraft}
                    disabled={!dirty || savingEdit}
                    className="btn-3d px-4 h-9 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span className="flex items-center gap-1 text-white text-xs font-semibold">
                      {savingEdit && <Loader2 className="w-3 h-3 animate-spin" />}
                      Save Changes
                    </span>
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

