import { Modal } from '../../../components/ui/Modal';

interface SupplierFormState {
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  taxId: string;
  vendorCode: string;
  address: string;
}

interface SupplierFormModalProps {
  open: boolean;
  editing: any;
  form: SupplierFormState;
  setForm: (form: SupplierFormState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function SupplierFormModal({
  open,
  editing,
  form,
  setForm,
  onClose,
  onSubmit,
}: SupplierFormModalProps) {
  if (!open) return null;

  return (
    <Modal onClose={onClose}>
      <form onSubmit={onSubmit} className="bg-surface rounded-xl w-full max-w-md p-5 space-y-4 max-h-[85vh] overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink">{editing ? 'Edit Supplier' : 'Add Supplier'}</h3>
          <button type="button" onClick={onClose} className="text-ink-faint hover:text-ink-muted">✕</button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1 md:col-span-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Name *</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Contact Person</label>
            <input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Email</label>
            <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Tax ID</label>
            <input value={form.taxId} onChange={(e) => setForm({ ...form, taxId: e.target.value })} className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Vendor Code</label>
            <input value={form.vendorCode} onChange={(e) => setForm({ ...form, vendorCode: e.target.value })} placeholder="e.g. A" className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]" />
            <p className="text-[9px] text-ink-faint">Used in lot codes (SOP KIB/QCA/010). Optional.</p>
          </div>
          <div className="space-y-1 md:col-span-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Address</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]" />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg border border-line text-xs font-semibold text-ink-muted">
            Cancel
          </button>
          <button type="submit" className="btn-3d px-4 h-9">
            <span className="text-white text-xs font-semibold">{editing ? 'Save Changes' : 'Add Supplier'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
