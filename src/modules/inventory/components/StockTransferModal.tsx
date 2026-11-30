import { useEffect, useMemo, useState } from 'react';
import { FormModal } from '../../../components/ui/FormModal';
import { ConfirmationModal } from '../../../components/ui/ConfirmationModal';
import { PackQuantityPreview } from '../../../components/ui/PackQuantityPreview';
import { axiosClient } from '../../../lib/axiosClient';
import { formatNumber } from '../../../lib/format';
import type { StockRow } from './MaterialSetsModal';

export interface TransferInitialValues {
  materialId: string;
  quantity: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  unitOfMeasure: string;
}

export interface TransferMaterialOption {
  id: string;
  name: string;
  sku: string;
  unitOfMeasure?: string;
}

export interface TransferWarehouseOption {
  id: string;
  name: string;
  code?: string;
}

export interface StockTransferModalProps {
  open: boolean;
  onClose: () => void;
  materials: TransferMaterialOption[];
  warehouses: TransferWarehouseOption[];
  stock: StockRow[];
  initialValues?: TransferInitialValues | null;
  onSuccess: (message: string) => void;
}

const EMPTY_FORM: TransferInitialValues = {
  materialId: '',
  quantity: '',
  fromWarehouseId: '',
  toWarehouseId: '',
  unitOfMeasure: '',
};

const inputClass =
  'w-full bg-surface-2 border border-line rounded-full py-2.5 px-4 text-xs text-ink focus:outline-none focus:border-[#EA4335]';
const labelClass = 'block text-xs font-semibold text-ink mb-1.5';

export function StockTransferModal({
  open,
  onClose,
  materials,
  warehouses,
  stock,
  initialValues,
  onSuccess,
}: StockTransferModalProps) {
  const [tr, setTr] = useState<TransferInitialValues>(EMPTY_FORM);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTr(initialValues ?? EMPTY_FORM);
      setError('');
      setConfirmOpen(false);
    } else {
      setTr(EMPTY_FORM);
      setError('');
      setConfirmOpen(false);
      setSaving(false);
    }
  }, [open, initialValues]);

  const selectedMaterial = useMemo(
    () => materials.find((m) => m.id === tr.materialId),
    [materials, tr.materialId]
  );

  const selectedUnit = selectedMaterial?.unitOfMeasure || tr.unitOfMeasure;

  const transferAvailable = useMemo(() => {
    if (!tr.materialId || !tr.fromWarehouseId) return null;
    return stock
      .filter((s) => s.materialId === tr.materialId && s.warehouseId === tr.fromWarehouseId)
      .reduce((sum, s) => sum + Number(s.quantity), 0);
  }, [stock, tr.materialId, tr.fromWarehouseId]);

  const handleClose = () => {
    if (saving) return;
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tr.materialId || !tr.quantity || !tr.fromWarehouseId || !tr.toWarehouseId) {
      setError('Complete all fields');
      return;
    }
    if (tr.fromWarehouseId === tr.toWarehouseId) {
      setError('Destination warehouse must differ from the source warehouse.');
      return;
    }
    const available = transferAvailable ?? 0;
    if (available <= 0) {
      setError('There is no stock left to transfer from the source warehouse.');
      return;
    }
    if (Number(tr.quantity) <= 0) {
      setError('Quantity must be greater than zero');
      return;
    }
    if (Number(tr.quantity) > available) {
      setError(`Only ${available} ${selectedUnit || 'units'} available in the source warehouse.`);
      return;
    }
    setError('');
    setConfirmOpen(true);
  };

  const confirmTransfer = async () => {
    setSaving(true);
    setError('');
    try {
      await axiosClient.post('/inventory/stock/transfer', {
        materialId: tr.materialId,
        quantity: Number(tr.quantity),
        unitOfMeasure: selectedUnit || 'units',
        fromWarehouseId: tr.fromWarehouseId,
        toWarehouseId: tr.toWarehouseId,
      });
      setConfirmOpen(false);
      onSuccess('Transfer completed successfully.');
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Transfer failed';
      setError(msg);
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <FormModal
        open={open}
        onClose={handleClose}
        title="Internal Transfer"
        subtitle="Move material stock between warehouses."
        onSubmit={handleSubmit}
        submitLabel="Transfer (2 entries)"
        isSubmitting={saving}
        error={error || null}
        size="lg"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className={labelClass}>Material *</label>
            <select
              value={tr.materialId}
              onChange={(e) => {
                const mat = materials.find((m) => m.id === e.target.value);
                setTr({
                  ...tr,
                  materialId: e.target.value,
                  unitOfMeasure: mat?.unitOfMeasure || '',
                });
              }}
              disabled={saving}
              className={inputClass}
            >
              <option value="">Material…</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.sku})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>From Warehouse *</label>
            <select
              value={tr.fromWarehouseId}
              onChange={(e) => setTr({ ...tr, fromWarehouseId: e.target.value })}
              disabled={saving}
              className={inputClass}
            >
              <option value="">From warehouse…</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>To Warehouse *</label>
            <select
              value={tr.toWarehouseId}
              onChange={(e) => setTr({ ...tr, toWarehouseId: e.target.value })}
              disabled={saving}
              className={inputClass}
            >
              <option value="">To warehouse…</option>
              {warehouses
                .filter((w) => !tr.fromWarehouseId || w.id !== tr.fromWarehouseId)
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <label className={labelClass}>Quantity *</label>
            <input
              value={tr.quantity}
              onChange={(e) => setTr({ ...tr, quantity: e.target.value })}
              type="number"
              min="0.0001"
              step="any"
              placeholder="Quantity"
              disabled={saving}
              className={inputClass}
            />
            <div className="px-2">
              <PackQuantityPreview quantity={tr.quantity} unit={selectedUnit} />
            </div>
          </div>
        </div>

        {transferAvailable !== null && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              transferAvailable <= 0
                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
                : 'border-line bg-surface-2/60 text-ink-muted'
            }`}
          >
            Available in source warehouse:{' '}
            <span className="font-semibold text-ink">{formatNumber(transferAvailable)}</span>{' '}
            {selectedUnit ?? ''}
            {transferAvailable <= 0 ? ' — nothing can be transferred from here.' : ''}
          </div>
        )}
      </FormModal>

      <ConfirmationModal
        open={confirmOpen}
        type="submit"
        title="Transfer Stock"
        description="Transfer this quantity between warehouses."
        onConfirm={confirmTransfer}
        onCancel={() => {
          if (!saving) setConfirmOpen(false);
        }}
        isLoading={saving}
        confirmText="Transfer"
      />
    </>
  );
}
