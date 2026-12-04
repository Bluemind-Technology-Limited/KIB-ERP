import { useEffect, useState } from 'react';
import { FormModal } from '../../../components/ui/FormModal';
import { axiosClient } from '../../../lib/axiosClient';
import { formatQty } from '../../../lib/format';
import type { StockRow } from './MaterialSetsModal';

export interface EditStockMinModalProps {
  item: StockRow | null;
  initialMinQuantity: number;
  onClose: () => void;
  onSaved: () => void;
}

const inputClass =
  'w-full bg-surface-2 border border-line rounded-full py-2.5 px-4 text-xs text-ink focus:outline-none focus:border-[#EA4335] disabled:opacity-50 disabled:cursor-not-allowed';
const labelClass = 'block text-xs font-semibold text-ink mb-1.5';

export function EditStockMinModal({
  item,
  initialMinQuantity,
  onClose,
  onSaved,
}: EditStockMinModalProps) {
  const [minQuantity, setMinQuantity] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (item) {
      setMinQuantity(String(initialMinQuantity || 0));
      setError('');
    } else {
      setMinQuantity('');
      setError('');
      setSaving(false);
    }
  }, [item, initialMinQuantity]);

  const handleClose = () => {
    if (saving) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;

    setSaving(true);
    setError('');
    try {
      await axiosClient.put(`/inventory/stock/${item.materialId}`, {
        minQuantity: Number(minQuantity) || 0,
      });
      onSaved();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to update stock item';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormModal
      open={Boolean(item)}
      onClose={handleClose}
      title="Edit Stock Item"
      subtitle={item ? `${item.materialName} · ${item.sku}` : undefined}
      onSubmit={handleSubmit}
      submitLabel={saving ? 'Saving…' : 'Save Changes'}
      isSubmitting={saving}
      error={error || null}
      size="md"
    >
      {item && (
        <>
          <div className="rounded-xl border border-line bg-surface-2/60 p-3.5 space-y-3">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Material</p>
              <p className="text-xs font-semibold text-ink mt-0.5">{item.materialName}</p>
              <p className="text-[10px] text-ink-faint tabular-nums">{item.sku}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-line">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">
                  Current Quantity
                </p>
                <p className="text-xs font-bold text-emerald-600 dark:text-emerald-300 mt-0.5">
                  {formatQty(item.quantity, item.unitOfMeasure)}
                </p>
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">
                  Warehouse
                </p>
                <p className="text-xs font-semibold text-ink mt-0.5">
                  {item.warehouseName || '—'}
                </p>
              </div>
            </div>
          </div>

          <div>
            <label className={labelClass}>Min Quantity (Alert Threshold)</label>
            <input
              type="number"
              min="0"
              step="any"
              value={minQuantity}
              onChange={(e) => setMinQuantity(e.target.value)}
              placeholder="Minimum quantity"
              disabled={saving}
              className={inputClass}
            />
          </div>
        </>
      )}
    </FormModal>
  );
}
