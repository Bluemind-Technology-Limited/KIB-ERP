import { useEffect, useMemo, useState } from 'react';
import { FormModal } from '../../../components/ui/FormModal';
import { ConfirmationModal } from '../../../components/ui/ConfirmationModal';
import { PackQuantityPreview } from '../../../components/ui/PackQuantityPreview';
import { axiosClient } from '../../../lib/axiosClient';
import { formatNumber } from '../../../lib/format';
import type { StockRow } from './MaterialSetsModal';
import type { TransferMaterialOption, TransferWarehouseOption } from './StockTransferModal';

export interface AdjustmentInitialValues {
  materialId: string;
  quantity: string;
  warehouseId: string;
  unitOfMeasure: string;
  reason: string;
  operation: 'add' | 'subtract';
}

export interface StockAdjustmentModalProps {
  open: boolean;
  onClose: () => void;
  materials: TransferMaterialOption[];
  warehouses: TransferWarehouseOption[];
  stock: StockRow[];
  initialValues?: AdjustmentInitialValues | null;
  onSuccess: (message: string) => void;
}

const EMPTY_FORM: AdjustmentInitialValues = {
  materialId: '',
  quantity: '',
  warehouseId: '',
  unitOfMeasure: '',
  reason: '',
  operation: 'add',
};

const inputClass =
  'w-full bg-surface-2 border border-line rounded-full py-2.5 px-4 text-xs text-ink focus:outline-none focus:border-[#EA4335]';
const labelClass = 'block text-xs font-semibold text-ink mb-1.5';

export function StockAdjustmentModal({
  open,
  onClose,
  materials,
  warehouses,
  stock,
  initialValues,
  onSuccess,
}: StockAdjustmentModalProps) {
  const [adj, setAdj] = useState<AdjustmentInitialValues>(EMPTY_FORM);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setAdj(initialValues ?? EMPTY_FORM);
      setError('');
      setConfirmOpen(false);
    } else {
      setAdj(EMPTY_FORM);
      setError('');
      setConfirmOpen(false);
      setSaving(false);
    }
  }, [open, initialValues]);

  const selectedMaterial = useMemo(
    () => materials.find((m) => m.id === adj.materialId),
    [materials, adj.materialId]
  );

  const selectedUnit = selectedMaterial?.unitOfMeasure || adj.unitOfMeasure;

  const availableInWarehouse = useMemo(() => {
    if (!adj.materialId || !adj.warehouseId) return null;
    return stock
      .filter((s) => s.materialId === adj.materialId && s.warehouseId === adj.warehouseId)
      .reduce((sum, s) => sum + Number(s.quantity), 0);
  }, [stock, adj.materialId, adj.warehouseId]);

  const handleClose = () => {
    if (saving) return;
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adj.materialId || !adj.quantity || !adj.warehouseId) {
      setError('Complete all fields');
      return;
    }
    if (Number(adj.quantity) <= 0) {
      setError('Quantity must be greater than zero');
      return;
    }
    if (adj.operation === 'subtract') {
      const available = availableInWarehouse ?? 0;
      if (available <= 0) {
        setError('There is no stock in that warehouse to remove.');
        return;
      }
      if (Number(adj.quantity) > available) {
        setError(`Only ${available} ${selectedUnit || 'units'} available — stock cannot go below zero.`);
        return;
      }
    }
    setError('');
    setConfirmOpen(true);
  };

  const confirmAdjust = async () => {
    setSaving(true);
    setError('');
    try {
      const signedQuantity = adj.operation === 'add' ? Number(adj.quantity) : -Number(adj.quantity);
      await axiosClient.post('/inventory/stock/adjustment', {
        materialId: adj.materialId,
        quantity: signedQuantity,
        unitOfMeasure: selectedUnit || 'units',
        warehouseId: adj.warehouseId,
        reason: adj.reason,
      });
      setConfirmOpen(false);
      onSuccess('Adjustment posted successfully.');
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Adjustment failed';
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
        title="Inventory Adjustment"
        subtitle="Add or remove stock from your inventory. All adjustments are recorded with your user ID."
        onSubmit={handleSubmit}
        submitLabel="Post Adjustment"
        isSubmitting={saving}
        error={error || null}
        size="lg"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={labelClass}>Material *</label>
            <select
              value={adj.materialId}
              onChange={(e) => {
                const mat = materials.find((m) => m.id === e.target.value);
                setAdj({
                  ...adj,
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
            <label className={labelClass}>Warehouse *</label>
            <select
              value={adj.warehouseId}
              onChange={(e) => setAdj({ ...adj, warehouseId: e.target.value })}
              disabled={saving}
              className={inputClass}
            >
              <option value="">Warehouse…</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Operation *</label>
            <select
              value={adj.operation}
              onChange={(e) =>
                setAdj({ ...adj, operation: e.target.value as 'add' | 'subtract' })
              }
              disabled={saving}
              className={`${inputClass} font-semibold`}
            >
              <option value="add">Add Stock</option>
              <option value="subtract">Remove Stock</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className={labelClass}>Quantity *</label>
            <input
              value={adj.quantity}
              onChange={(e) => setAdj({ ...adj, quantity: e.target.value })}
              type="number"
              min="0.0001"
              step="any"
              placeholder="Quantity"
              disabled={saving}
              className={inputClass}
            />
            <div className="px-2">
              <PackQuantityPreview quantity={adj.quantity} unit={selectedUnit} />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass}>Reason (optional)</label>
            <input
              value={adj.reason}
              onChange={(e) => setAdj({ ...adj, reason: e.target.value })}
              placeholder="Reason (optional)"
              disabled={saving}
              className={inputClass}
            />
          </div>
        </div>

        {availableInWarehouse !== null && (
          <div className="rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 text-xs text-ink-muted">
            Current stock in selected warehouse:{' '}
            <span className="font-semibold text-ink">{formatNumber(availableInWarehouse)}</span>{' '}
            {selectedUnit ?? ''}
          </div>
        )}
      </FormModal>

      <ConfirmationModal
        open={confirmOpen}
        type="submit"
        title="Post Adjustment"
        description="Record this stock adjustment in the inventory ledger."
        onConfirm={confirmAdjust}
        onCancel={() => {
          if (!saving) setConfirmOpen(false);
        }}
        isLoading={saving}
        confirmText="Post"
      />
    </>
  );
}
