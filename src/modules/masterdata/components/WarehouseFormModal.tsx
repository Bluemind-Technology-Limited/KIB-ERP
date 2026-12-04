import { FormModal } from '../../../components/ui/FormModal';

interface WarehouseFormState {
  name: string;
  code: string;
  address: string;
  /** MATERIAL (raw/packaging) or FINISHED (finished goods). */
  identifier: 'MATERIAL' | 'FINISHED';
}

interface WarehouseFormModalProps {
  open: boolean;
  mode?: 'create' | 'edit';
  form: WarehouseFormState;
  setForm: (form: WarehouseFormState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  error?: string | null;
}

export function WarehouseFormModal({
  open,
  mode = 'create',
  form,
  setForm,
  onClose,
  onSubmit,
  error,
}: WarehouseFormModalProps) {
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={mode === 'edit' ? 'Edit Warehouse' : 'Add Warehouse'}
      onSubmit={onSubmit}
      submitLabel={mode === 'edit' ? 'Save changes' : 'Create Warehouse'}
      error={error}
    >
      <div className="space-y-3">
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-faint mb-1">
            Warehouse Name *
          </label>
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Warehouse name (e.g. Main Store)"
            className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
            required
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-faint mb-1">
            Code *
          </label>
          <input
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            placeholder="Code (e.g. WH-MAIN)"
            className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335] disabled:bg-surface-2 disabled:text-ink-faint"
            disabled={mode === 'edit'}
            required
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-faint mb-1">
            Holds *
          </label>
          <select
            value={form.identifier}
            onChange={(e) =>
              setForm({ ...form, identifier: e.target.value as 'MATERIAL' | 'FINISHED' })
            }
            className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs focus:outline-none focus:border-[#EA4335]"
          >
            <option value="MATERIAL">Material — raw & packaging stock</option>
            <option value="FINISHED">Finished — finished goods</option>
          </select>
          <p className="mt-1 text-[9px] text-ink-faint">
            Station screens only offer warehouses that match what they receive.
          </p>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-faint mb-1">
            Address
          </label>
          <input
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            placeholder="Address (optional)"
            className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
          />
        </div>
      </div>
    </FormModal>
  );
}

