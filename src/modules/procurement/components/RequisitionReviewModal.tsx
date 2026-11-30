import { Check, Loader2, Plus, Trash2, X } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';

interface RequisitionReviewModalProps {
  detailLoading: boolean;
  selected: any;
  error: string | null;
  editItems: any[];
  editNotes: string;
  setEditNotes: (notes: string) => void;
  markDirty: () => void;
  dirty: boolean;
  saving: boolean;
  isProcessing: boolean;
  canEdit: boolean;
  reqStatusBadge: Record<string, string>;
  materials: any[];
  materialFor: (id: string) => any;
  suppliersFor: (id: string) => any[];
  PackQuantityPreview: React.ComponentType<{ quantity: string; unit: string }>;
  onClose: () => void;
  onAddItem: () => void;
  onRemoveItem: (idx: number) => void;
  onSelectMaterial: (idx: number, materialId: string) => void;
  onUpdateItem: (idx: number, patch: any) => void;
  onSaveItems: () => void;
  onAction: (action: 'approve' | 'reject') => void;
}

export function RequisitionReviewModal({
  detailLoading,
  selected,
  error,
  editItems,
  editNotes,
  setEditNotes,
  markDirty,
  dirty,
  saving,
  isProcessing,
  canEdit,
  reqStatusBadge,
  materials,
  materialFor,
  suppliersFor,
  PackQuantityPreview,
  onClose,
  onAddItem,
  onRemoveItem,
  onSelectMaterial,
  onUpdateItem,
  onSaveItems,
  onAction,
}: RequisitionReviewModalProps) {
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

            <div className="space-y-2">
              {editItems.map((item, idx) => {
                const materialSuppliers = suppliersFor(item.materialId);
                const options = materials.filter(
                  (m) =>
                    m.id === item.materialId ||
                    !editItems.some((other, i) => i !== idx && other.materialId === m.id)
                );

                return (
                  <div key={idx} className="rounded-lg border border-line bg-surface-2/40 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-ink-muted">Item {idx + 1}</span>
                      {canEdit && editItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onRemoveItem(idx)}
                          className="text-ink-faint hover:text-rose-500 p-0.5"
                          title="Remove item"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Material *</label>
                      {canEdit ? (
                        <select
                          value={item.materialId}
                          onChange={(e) => onSelectMaterial(idx, e.target.value)}
                          className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs focus:outline-none focus:border-[#EA4335]"
                        >
                          <option value="">Select material…</option>
                          {options.map((m) => (
                            <option key={m.id} value={m.id}>{m.name} ({m.sku})</option>
                          ))}
                        </select>
                      ) : (
                        <p className="text-xs text-ink">{materialFor(item.materialId)?.name ?? item.materialId}</p>
                      )}
                    </div>

                    {item.materialId && (
                      <div className="rounded-md border border-line bg-surface px-2.5 py-2">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint mb-1">Supplier</p>
                        {materialSuppliers.length === 0 ? (
                          <p className="text-[10px] text-amber-600 dark:text-amber-300">No supplier linked to this material yet.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {materialSuppliers.map((s) => (
                              <div key={s.id} className="text-[10px] leading-tight">
                                <p className="font-semibold text-ink">
                                  {s.name}
                                  {s.contactPerson && <span className="font-normal text-ink-muted"> · {s.contactPerson}</span>}
                                </p>
                                {(s.email || s.phone) && (
                                  <p className="text-[9px] text-ink-faint">
                                    {[s.email, s.phone].filter(Boolean).join(' · ')}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Quantity *</label>
                        <input
                          value={item.quantity}
                          readOnly={!canEdit}
                          onChange={(e) => onUpdateItem(idx, { quantity: e.target.value })}
                          placeholder="e.g. 10"
                          type="number"
                          min="0.0001"
                          step="any"
                          className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs focus:outline-none focus:border-[#EA4335] read-only:bg-surface-2"
                        />
                        <PackQuantityPreview quantity={item.quantity} unit={item.unitOfMeasure} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Unit</label>
                        <input value={item.unitOfMeasure} readOnly placeholder="UoM" className="h-9 w-full rounded-lg border border-line px-2 text-xs bg-surface-2" />
                      </div>
                    </div>
                  </div>
                );
              })}

              {canEdit && (
                <button
                  type="button"
                  onClick={onAddItem}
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
                readOnly={!canEdit}
                onChange={(e) => {
                  setEditNotes(e.target.value);
                  markDirty();
                }}
                rows={3}
                placeholder="Reason, urgency, etc."
                className="w-full rounded-lg border border-line px-3 py-2 text-xs focus:outline-none focus:border-[#EA4335] resize-none read-only:bg-surface-2"
              />
            </div>

            {selected.purchaseOrders && selected.purchaseOrders.length > 0 && (
              <p className="text-[10px] text-amber-600 dark:text-amber-300">
                A purchase order already exists for this requisition; editing is locked.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 rounded-lg border border-line text-xs font-semibold text-ink-muted hover:bg-surface-2"
              >
                Close
              </button>
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={onSaveItems}
                    disabled={!dirty || saving}
                    className="h-9 px-4 rounded-lg border border-line text-xs font-semibold text-ink-muted hover:bg-surface-2 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                  >
                    {saving && <Loader2 className="w-3 h-3 animate-spin" />}
                    Save changes
                  </button>
                  <button
                    type="button"
                    onClick={() => onAction('reject')}
                    disabled={saving || isProcessing}
                    className="h-9 px-4 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 disabled:opacity-40 flex items-center gap-1 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10"
                  >
                    <X className="w-3 h-3" /> Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => onAction('approve')}
                    disabled={saving || isProcessing}
                    className="h-9 px-4 rounded-lg border border-emerald-200 text-emerald-600 text-xs font-semibold hover:bg-emerald-50 disabled:opacity-40 flex items-center gap-1 dark:border-emerald-500/30 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                  >
                    <Check className="w-3 h-3" /> Approve
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

