import { Modal } from '../../../components/ui/Modal';

export interface Product {
  id: string;
  name: string;
  sku: string;
  category?: string | null;
  unitOfMeasure: string;
  packSize?: string | number | null;
  packUnit?: string | null;
  requiresLot: boolean;
  shelfLifeDays?: number | null;
  traceabilityCode?: string | null;
  status: string;
}

export interface ProductFormState {
  name: string;
  sku: string;
  category: string;
  packSize: string;
  packUnit: string;
  shelfLifeDays: string;
  requiresLot: boolean;
}

export function emptyForm(): ProductFormState {
  return {
    name: '',
    sku: '',
    category: '',
    packSize: '',
    packUnit: 'KG',
    shelfLifeDays: '730',
    requiresLot: true,
  };
}

interface ProductFormModalProps {
  open: boolean;
  editing: Product | null;
  form: ProductFormState;
  setForm: (form: ProductFormState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function ProductFormModal({
  open,
  editing,
  form,
  setForm,
  onClose,
  onSubmit,
}: ProductFormModalProps) {
  if (!open) return null;

  return (
    <Modal onClose={onClose}>
      <form onSubmit={onSubmit} className="bg-surface rounded-xl w-full max-w-lg p-5 space-y-4 max-h-[85vh] overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink">{editing ? 'Edit Product' : 'Add Product'}</h3>
          <button type="button" onClick={onClose} className="text-ink-faint hover:text-ink-muted">✕</button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Name *</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">SKU</label>
            <input
              value={editing ? form.sku : 'Auto-generated'}
              disabled
              className="h-9 w-full rounded-lg border border-line px-3 text-xs bg-surface-2 text-ink-muted focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Category</label>
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Seasoning, Beverage" className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Unit of Measure *</label>
            <div className="flex gap-2">
              <input
                type="number"
                min="0.0001"
                step="any"
                value={form.packSize}
                onChange={(e) => setForm({ ...form, packSize: e.target.value })}
                placeholder="100"
                className="h-9 w-24 rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
              />
              <select
                value={form.packUnit}
                onChange={(e) => setForm({ ...form, packUnit: e.target.value })}
                className="h-9 flex-1 rounded-lg border border-line bg-surface px-2 text-xs focus:outline-none focus:border-[#EA4335]"
              >
                <option value="KG">KG</option>
                <option value="G">G</option>
                <option value="PCS">PCS</option>
              </select>
            </div>
            <p className="text-[9px] text-ink-faint">
              One unit = {form.packSize || '0'} {form.packUnit}. Quantities are counted in these units.
            </p>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Expiry Period (days)</label>
            <input
              value={form.shelfLifeDays}
              onChange={(e) => setForm({ ...form, shelfLifeDays: e.target.value })}
              type="number"
              min="1"
              placeholder="730"
              className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
            />
            <p className="text-[9px] text-ink-faint">Defaults to 730 days (2 years) unless edited.</p>
          </div>
          <div className="space-y-1 flex items-end">
            <label className="flex items-center gap-2 h-9 text-xs text-ink-muted cursor-pointer">
              <input type="checkbox" checked={form.requiresLot} onChange={(e) => setForm({ ...form, requiresLot: e.target.checked })} className="accent-[#EA4335]" />
              Batch/Lot tracking
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg border border-line text-xs font-semibold text-ink-muted">
            Cancel
          </button>
          <button type="submit" className="btn-3d px-4 h-9">
            <span className="text-white text-xs font-semibold">{editing ? 'Save Changes' : 'Create Product'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
