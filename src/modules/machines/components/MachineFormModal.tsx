import { Modal } from '../../../components/ui/Modal';

interface MachineFormState {
  name: string;
  code: string;
  serialNumber: string;
  categoryId: string;
  departmentId: string;
  status: string;
  locationId: string;
}

interface MachineFormModalProps {
  open: boolean;
  editingMachine: any;
  form: MachineFormState;
  setForm: (form: MachineFormState) => void;
  categories: { id: string; name: string }[];
  departments: { id: string; name: string }[];
  locations: { id: string; name: string }[];
  statuses: string[];
  loadingDropdowns: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  error?: string | null;
}

export function MachineFormModal({
  open,
  editingMachine,
  form,
  setForm,
  categories,
  departments,
  locations,
  statuses,
  loadingDropdowns,
  isSaving,
  onClose,
  onSubmit,
  error,
}: MachineFormModalProps) {
  if (!open) return null;

  return (
    <Modal onClose={onClose} error={error}>
      <form onSubmit={onSubmit} className="bg-surface rounded-xl w-full max-w-lg p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink">
            {editingMachine ? 'Edit machine' : 'Add machine'}
          </h3>
          <button type="button" onClick={onClose} className="text-ink-faint hover:text-ink-muted">
            ✕
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Bottling Line A"
              className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Code *</label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="e.g., BL-001"
                disabled={!!editingMachine}
                className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335] disabled:bg-surface-2"
                required
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Serial Number *</label>
              <input
                type="text"
                value={form.serialNumber}
                onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                placeholder="e.g., SN12345"
                disabled={!!editingMachine}
                className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335] disabled:bg-surface-2"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Category *</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                disabled={!!editingMachine || loadingDropdowns}
                className="h-9 w-full rounded-lg border border-line px-2 text-xs focus:outline-none focus:border-[#EA4335] disabled:bg-surface-2"
                required
              >
                <option value="">Select category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Department *</label>
              <select
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                disabled={!!editingMachine || loadingDropdowns}
                className="h-9 w-full rounded-lg border border-line px-2 text-xs focus:outline-none focus:border-[#EA4335] disabled:bg-surface-2"
                required
              >
                <option value="">Select department</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="h-9 w-full rounded-lg border border-line px-2 text-xs focus:outline-none focus:border-[#EA4335]"
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Location</label>
              <select
                value={form.locationId}
                onChange={(e) => setForm({ ...form, locationId: e.target.value })}
                disabled={loadingDropdowns}
                className="h-9 w-full rounded-lg border border-line px-2 text-xs focus:outline-none focus:border-[#EA4335] disabled:bg-surface-2"
              >
                <option value="">Select location</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-line pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg bg-slate-600 px-4 text-xs font-bold text-white transition-colors hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="h-9 rounded-lg bg-[#EA4335] px-4 text-xs font-bold text-white transition-colors hover:brightness-95 disabled:opacity-50"
          >
            {isSaving ? 'Saving…' : editingMachine ? 'Update machine' : 'Add machine'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
