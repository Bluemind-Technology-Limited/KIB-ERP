import { FormModal } from '../../../components/ui/FormModal';

interface WarehouseFormState {
  name: string;
  code: string;
  address: string;
}

interface WarehouseFormModalProps {
  open: boolean;
  form: WarehouseFormState;
  setForm: (form: WarehouseFormState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  error?: string | null;
}

export function WarehouseFormModal({
  open,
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
      title="Add Warehouse"
      onSubmit={onSubmit}
      submitLabel="Create Warehouse"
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
            className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
            required
          />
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

