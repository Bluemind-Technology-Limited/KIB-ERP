import { useState, type FormEvent } from 'react';
import axios from 'axios';
import { X } from 'lucide-react';
import { FormModal } from '../../../components/ui/FormModal';
import { ConfirmationModal } from '../../../components/ui/ConfirmationModal';
import { DangerModal } from '../../../components/ui/DangerModal';
import { axiosClient } from '../../../lib/axiosClient';
import { toast } from '../../../stores/useToastStore';

export interface SupplierOption {
  id: string;
  name: string;
}

export interface Material {
  id: string;
  name: string;
  sku: string;
  type: 'RAW' | 'PACKAGING' | 'FINISHED';
  category?: string | null;
  /** Rendered pack label, e.g. "25 KG". */
  unitOfMeasure: string;
  /** Physical pack definition: 25 + KG. */
  packSize?: string | number | null;
  packUnit?: string | null;
  /** SOP KIB/QCA/010 — numeric ingredient code used in the lot code (e.g. "1"). */
  traceabilityCode?: string | null;
  barcode?: string | null;
  defaultExpiryDate?: string | null;
  requiresLot: boolean;
  attachments?: { name?: string; url?: string; kind?: string }[] | null;
  status: string;
  suppliers?: Array<{ supplier: { id: string; name: string } }>;
}

export interface MaterialFormModalProps {
  open?: boolean;
  editing: Material | null;
  suppliers: SupplierOption[];
  onClose: () => void;
  onSaved: () => void;
}

interface MaterialFormState {
  name: string;
  sku: string;
  type: string;
  category: string;
  packSize: string;
  packUnit: string;
  traceabilityCode: string;
  requiresLot: boolean;
  supplierIds: string[];
}

interface PackInfo {
  unitOfMeasure?: string;
  packSize?: number;
  packUnit?: string;
}

interface PackChangeState {
  payload: Record<string, unknown>;
  message: string;
  currentPack?: PackInfo;
  requestedPack?: PackInfo;
  usage?: number;
}

interface MaterialErrorPayload {
  error?: string;
  requiresConfirmation?: boolean;
  currentPack?: PackInfo;
  requestedPack?: PackInfo;
  usage?: number;
}

const inputClass =
  'w-full bg-surface-2 border border-line rounded-full py-2.5 px-4 text-xs text-ink focus:outline-none focus:border-[#EA4335]';
const disabledInputClass =
  'w-full bg-surface-3/60 border border-line rounded-full py-2.5 px-4 text-xs text-ink-muted cursor-not-allowed';
const labelClass = 'block text-xs font-semibold text-ink mb-1.5';

function buildInitialForm(editing: Material | null): MaterialFormState {
  if (!editing) {
    return {
      name: '',
      sku: '',
      type: 'RAW',
      category: '',
      packSize: '1',
      packUnit: 'KG',
      traceabilityCode: '',
      requiresLot: true,
      supplierIds: [],
    };
  }
  return {
    name: editing.name,
    sku: editing.sku,
    type: editing.type,
    category: editing.category ?? '',
    packSize: String(editing.packSize ?? 1),
    packUnit: editing.packUnit ?? 'KG',
    traceabilityCode: editing.traceabilityCode ?? '',
    requiresLot: editing.requiresLot,
    supplierIds: (editing.suppliers ?? []).map((s) => s.supplier.id),
  };
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError<MaterialErrorPayload>(err)) {
    return err.response?.data?.error || fallback;
  }
  return fallback;
}

export function MaterialFormModal({
  open = true,
  editing,
  suppliers,
  onClose,
  onSaved,
}: MaterialFormModalProps) {
  const [form, setForm] = useState<MaterialFormState>(() => buildInitialForm(editing));
  const [formError, setFormError] = useState<string | null>(null);
  const [createConfirmation, setCreateConfirmation] = useState(false);
  const [updateConfirmation, setUpdateConfirmation] = useState(false);
  const [packChangeConfirmation, setPackChangeConfirmation] = useState<PackChangeState | null>(null);
  const [saving, setSaving] = useState(false);

  const handleClose = () => {
    if (saving) return;
    onClose();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !(Number(form.packSize) > 0)) {
      setFormError('Name and a pack size greater than zero are required');
      return;
    }
    setFormError(null);
    if (editing) {
      setUpdateConfirmation(true);
    } else {
      setCreateConfirmation(true);
    }
  };

  const confirmSave = async () => {
    setSaving(true);
    const payload = { ...form, packSize: Number(form.packSize) };
    try {
      if (editing) {
        await axiosClient.patch(`/master-data/materials/${editing.id}`, payload, { toast: false });
        toast.success('Material updated');
        setUpdateConfirmation(false);
      } else {
        await axiosClient.post('/master-data/materials', payload);
        setCreateConfirmation(false);
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      if (
        editing &&
        axios.isAxiosError<MaterialErrorPayload>(err) &&
        err.response?.status === 409 &&
        err.response.data?.requiresConfirmation
      ) {
        const data = err.response.data;
        setUpdateConfirmation(false);
        setFormError(null);
        setPackChangeConfirmation({
          payload,
          message:
            'This material already has stock, batch, BOM or purchasing history. Confirm the pack change to save it.',
          currentPack: data.currentPack,
          requestedPack: data.requestedPack,
          usage: data.usage,
        });
        return;
      }
      setFormError(getErrorMessage(err, 'Failed to save material'));
      setCreateConfirmation(false);
      setUpdateConfirmation(false);
    } finally {
      setSaving(false);
    }
  };

  const confirmPackChange = async () => {
    if (!packChangeConfirmation || !editing) return;
    setSaving(true);
    try {
      await axiosClient.patch(
        `/master-data/materials/${editing.id}`,
        { ...packChangeConfirmation.payload, forcePackChange: true },
        { toast: false }
      );
      toast.success('Pack updated and recorded in the audit trail');
      setPackChangeConfirmation(null);
      onSaved();
      onClose();
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, 'Failed to save material'));
      setPackChangeConfirmation(null);
    } finally {
      setSaving(false);
    }
  };

  const availableSuppliers = suppliers.filter((s) => !form.supplierIds.includes(s.id));

  return (
    <>
      <FormModal
        open={open}
        onClose={handleClose}
        title={editing ? 'Edit Material' : 'Add Material'}
        subtitle={
          editing ? (
            <span className="tabular-nums">SKU: {editing.sku}</span>
          ) : (
            'Define material identity, pack unit, and linked suppliers.'
          )
        }
        onSubmit={handleSubmit}
        submitLabel={editing ? 'Save Changes' : 'Create Material'}
        isSubmitting={saving}
        error={formError}
        size="xl"
      >
        <div className="rounded-xl border border-line bg-surface-2/40 p-4 space-y-3.5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className={labelClass}>Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Black Pepper"
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className={labelClass}>SKU</label>
              <input
                type="text"
                value={editing ? form.sku : 'Auto-generated'}
                disabled
                className={disabledInputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Type *</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className={inputClass}
              >
                <option value="RAW">Raw</option>
                <option value="PACKAGING">Packaging</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>Traceability Code</label>
              <input
                type="text"
                value={form.traceabilityCode}
                onChange={(e) => setForm({ ...form, traceabilityCode: e.target.value })}
                placeholder="e.g. 1"
                className={inputClass}
              />
              <p className="text-[10px] text-ink-muted mt-1 px-2">
                Ingredient code used in lot codes (SOP KIB/QCA/010). Optional.
              </p>
            </div>

            <div className="md:col-span-2">
              <label className={labelClass}>Category</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="e.g. Flavour, Chemical"
                className={inputClass}
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface-2/40 p-4 space-y-3.5">
          <div>
            <label className={labelClass}>Unit of Measure *</label>
            <div className="flex gap-2">
              <input
                type="number"
                min="0.0001"
                step="any"
                value={form.packSize}
                onChange={(e) => setForm({ ...form, packSize: e.target.value })}
                placeholder="25"
                className={`${inputClass} max-w-[140px]`}
                required
              />
              <select
                value={form.packUnit}
                onChange={(e) => setForm({ ...form, packUnit: e.target.value })}
                className={inputClass}
              >
                <option value="KG">KG</option>
                <option value="G">G</option>
                <option value="PCS">PCS</option>
              </select>
            </div>
            <p className="text-[10px] text-ink-muted mt-1.5 px-2">
              One unit = {form.packSize || '0'} {form.packUnit}. Quantities are counted in these units.
            </p>
            {editing && (
              <p className="text-[10px] font-medium text-amber-600 dark:text-amber-300 mt-1 px-2">
                Changing the pack on a material with history requires confirmation and is audited.
              </p>
            )}
          </div>

          <label className="rounded-xl border border-line bg-surface px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-ink">Batch/Lot tracking</p>
              <p className="text-[10px] text-ink-muted">
                Require lot numbers when receiving and consuming this material.
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.requiresLot}
              onChange={(e) => setForm({ ...form, requiresLot: e.target.checked })}
              className="h-4 w-4 accent-[#EA4335] shrink-0"
            />
          </label>
        </div>

        <div className="rounded-xl border border-line bg-surface-2/40 p-4 space-y-3">
          <label className={labelClass}>Suppliers</label>
          {suppliers.length === 0 ? (
            <p className="text-xs text-ink-muted">
              No suppliers yet — add some in the Supplier Directory first.
            </p>
          ) : (
            <>
              <select
                value=""
                onChange={(e) => {
                  const id = e.target.value;
                  if (id && !form.supplierIds.includes(id)) {
                    setForm({ ...form, supplierIds: [...form.supplierIds, id] });
                  }
                }}
                className={inputClass}
              >
                <option value="">Select supplier…</option>
                {availableSuppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              {form.supplierIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {form.supplierIds.map((id) => {
                    const supplier = suppliers.find((x) => x.id === id);
                    const supplierName = supplier?.name ?? id;
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#EA4335]/10 border border-[#EA4335]/30 px-3 py-1 text-xs font-medium text-[#EA4335]"
                      >
                        <span>{supplierName}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${supplierName}`}
                          onClick={() =>
                            setForm({
                              ...form,
                              supplierIds: form.supplierIds.filter((x) => x !== id),
                            })
                          }
                          className="text-[#EA4335]/70 hover:text-[#EA4335] transition-colors cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </FormModal>

      {createConfirmation && (
        <ConfirmationModal
          type="create"
          title="Create Material"
          description="Add this new material to the system inventory."
          onConfirm={confirmSave}
          onCancel={() => {
            if (!saving) setCreateConfirmation(false);
          }}
          isLoading={saving}
        />
      )}

      {updateConfirmation && (
        <ConfirmationModal
          type="update"
          title="Update Material"
          description="Save changes to this material's information."
          onConfirm={confirmSave}
          onCancel={() => {
            if (!saving) setUpdateConfirmation(false);
          }}
          isLoading={saving}
          confirmText="Save"
        />
      )}

      {packChangeConfirmation && (
        <DangerModal
          title="Change pack size/unit?"
          subtitle={editing ? `${editing.name} (${editing.sku})` : undefined}
          description={packChangeConfirmation.message}
          confirmLabel="Change pack & save"
          loadingLabel="Saving…"
          onConfirm={confirmPackChange}
          onClose={() => {
            if (!saving) setPackChangeConfirmation(null);
          }}
          isLoading={saving}
        >
          <div className="rounded-xl border border-line bg-surface-2/60 p-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted">Pack change</span>
              <span className="font-semibold text-ink">
                {packChangeConfirmation.currentPack?.unitOfMeasure ?? 'current pack'} →{' '}
                {packChangeConfirmation.requestedPack?.unitOfMeasure ?? 'new pack'}
              </span>
            </div>
            {typeof packChangeConfirmation.usage === 'number' && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">Linked records</span>
                <span className="font-semibold text-ink">{packChangeConfirmation.usage}</span>
              </div>
            )}
            <p className="text-[11px] text-ink-muted pt-1 border-t border-line">
              Historical quantities will be interpreted using the new pack. This change is recorded in the audit trail.
            </p>
          </div>
        </DangerModal>
      )}
    </>
  );
}
