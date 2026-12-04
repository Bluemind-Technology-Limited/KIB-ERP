import { useEffect, useState } from 'react';
import { FormModal } from '../../../components/ui/FormModal';
import { ConfirmationModal } from '../../../components/ui/ConfirmationModal';
import { axiosClient } from '../../../lib/axiosClient';
import { formatQty } from '../../../lib/format';
import {
  IngredientBatchPickerModal,
  type IngredientBatchOption,
  type ReleaseIngredientItem,
} from './IngredientBatchPickerModal';

export interface ProductionOrderIngredient {
  id: string;
  materialId: string;
  projectedQuantity: number;
  releasedQuantity: number;
  material: { name: string; sku: string; unitOfMeasure: string };
}

export interface ProductionOrder {
  id: string;
  orderNumber: string;
  targetQuantity: number;
  status: string;
  scheduledStart?: string | null;
  createdAt: string;
  planLinked?: boolean;
  planNumber?: string | null;
  bom?: {
    productName: string;
    finishedSku?: { name: string; sku: string } | null;
  } | null;
  createdBy?: { fullName?: string } | null;
  productionIngredients?: ProductionOrderIngredient[];
}

export interface Warehouse {
  id: string;
  name: string;
  code: string;
}

export interface ProductionReleaseModalProps {
  order: ProductionOrder | null;
  warehouses: Warehouse[];
  onClose: () => void;
  onReleased: () => void;
}

const selectClass =
  'w-full bg-surface-2 border border-line rounded-full py-2.5 px-4 text-xs text-ink focus:outline-none focus:border-[#EA4335]';
const labelClass = 'block text-xs font-semibold text-ink mb-1.5';

export function ProductionReleaseModal({
  order,
  warehouses,
  onClose,
  onReleased,
}: ProductionReleaseModalProps) {
  const [warehouseId, setWarehouseId] = useState('');
  const [releaseForm, setReleaseForm] = useState<ReleaseIngredientItem[]>([]);
  const [ingredientBatches, setIngredientBatches] = useState<
    Record<string, IngredientBatchOption[]>
  >({});
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [pickingIngredientIdx, setPickingIngredientIdx] = useState<number | null>(null);
  const [releaseConfirmation, setReleaseConfirmation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!order) {
      setWarehouseId('');
      setReleaseForm([]);
      setIngredientBatches({});
      setLoadingBatches(false);
      setPickingIngredientIdx(null);
      setReleaseConfirmation(false);
      setSaving(false);
      setFormError('');
      return;
    }

    let cancelled = false;
    setWarehouseId('');
    setIngredientBatches({});
    setPickingIngredientIdx(null);
    setReleaseConfirmation(false);
    setSaving(false);
    setFormError('');

    const ingredients = order.productionIngredients ?? [];
    setReleaseForm(
      ingredients.map((ing) => ({
        id: ing.id,
        materialId: ing.materialId,
        name: ing.material.name,
        sku: ing.material.sku,
        projectedQuantity: Number(ing.projectedQuantity),
        releasedQuantity: Number(ing.projectedQuantity),
        batchLotId: '',
        batchNumber: '',
        unit: ing.material.unitOfMeasure,
      }))
    );

    const fetchBatches = async () => {
      setLoadingBatches(true);
      try {
        const batchesData: Record<string, IngredientBatchOption[]> = {};
        await Promise.all(
          ingredients.map(async (ing) => {
            const res = await axiosClient.get<{
              stock: Array<{
                batchLotId: string | null;
                batchNumber?: string | null;
                quantity: number;
                warehouseName: string;
                expiryDate?: string;
              }>;
            }>(`/inventory/stock?materialId=${ing.materialId}`);
            batchesData[ing.materialId] = res.data.stock
              .filter((s): s is typeof s & { batchLotId: string } => Boolean(s.batchLotId))
              .map((s) => ({
                id: s.batchLotId,
                batchNumber: s.batchNumber || 'No Batch',
                quantity: s.quantity,
                warehouseName: s.warehouseName,
                expiryDate: s.expiryDate,
              }));
          })
        );
        if (!cancelled) {
          setIngredientBatches(batchesData);
        }
      } catch (err) {
        console.error('Failed to load ingredient stock batches:', err);
        if (!cancelled) {
          setFormError('Failed to load ingredient stock batches.');
        }
      } finally {
        if (!cancelled) {
          setLoadingBatches(false);
        }
      }
    };

    fetchBatches();
    return () => {
      cancelled = true;
    };
  }, [order]);

  const handleClose = () => {
    if (saving) return;
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!order) return;
    if (!warehouseId) {
      setFormError('Select the warehouse to issue raw materials from');
      return;
    }
    const missingBatch = releaseForm.find((r) => !r.batchLotId);
    if (missingBatch) {
      setFormError(`Please select a batch for ${missingBatch.name}`);
      return;
    }
    setReleaseConfirmation(true);
  };

  const confirmRelease = async () => {
    if (!order) return;
    setSaving(true);
    setFormError('');
    try {
      await axiosClient.post(`/production/production-orders/${order.id}/release`, {
        warehouseId,
        ingredients: releaseForm.map((r) => ({
          id: r.id,
          releasedQuantity: Number(r.releasedQuantity),
          batchLotId: r.batchLotId,
        })),
      });
      setReleaseConfirmation(false);
      onReleased();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Release failed';
      setFormError(msg);
      setReleaseConfirmation(false);
    } finally {
      setSaving(false);
    }
  };

  const pickingIngredient =
    pickingIngredientIdx !== null ? (releaseForm[pickingIngredientIdx] ?? null) : null;

  return (
    <>
      <FormModal
        open={Boolean(order)}
        onClose={handleClose}
        title="Production Plan Details"
        subtitle={
          order ? (
            <>
              <span className="tabular-nums font-bold text-ink-2">{order.orderNumber}</span> —{' '}
              {order.bom?.finishedSku?.name ?? order.bom?.productName ?? ''}
            </>
          ) : undefined
        }
        onSubmit={handleSubmit}
        submitLabel={saving ? 'Releasing…' : 'Release Ingredients'}
        isSubmitting={saving}
        error={formError || null}
        size="xl"
      >
        <div>
          <label className={labelClass}>Issue raw materials from warehouse *</label>
          <select
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            disabled={saving}
            className={selectClass}
          >
            <option value="">Select warehouse…</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.code})
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="bg-surface-2/60 border-b border-line px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
            Pick List (BOM Ingredients)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-2/30 text-[9px] uppercase tracking-wider text-ink-faint">
                  <th className="px-4 py-2.5 font-semibold">Ingredient</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Required</th>
                  <th className="px-4 py-2.5 font-semibold">Selected Batch</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {releaseForm.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-xs text-ink-faint">
                      No BOM ingredients configured for this order.
                    </td>
                  </tr>
                ) : (
                  releaseForm.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-surface-2/40 transition-colors">
                      <td className="px-4 py-2.5">
                        <p className="font-bold text-ink-2 leading-tight">{item.name}</p>
                        <p className="text-[9px] text-ink-faint tabular-nums">{item.sku}</p>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-ink-muted">
                        {formatQty(item.projectedQuantity, item.unit, 2)}
                      </td>
                      <td className="px-4 py-2.5">
                        {item.batchLotId ? (
                          <div className="flex flex-col">
                            <span className="tabular-nums font-bold text-indigo-600 dark:text-indigo-300">
                              {item.batchNumber}
                            </span>
                            <span className="text-[9px] text-ink-faint">
                              Qty: {formatQty(item.releasedQuantity, item.unit)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-rose-500 italic">Not picked</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setPickingIngredientIdx(idx)}
                          disabled={saving}
                          className={`rounded-full px-3 text-[10px] font-bold transition-colors cursor-pointer ${
                            item.batchLotId
                              ? 'border border-line bg-surface text-ink-muted hover:bg-surface-2 hover:text-ink'
                              : 'bg-indigo-600 text-white hover:bg-indigo-700'
                          }`}
                        >
                          {item.batchLotId ? 'Change Batch' : 'Pick Batch'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </FormModal>

      <IngredientBatchPickerModal
        open={pickingIngredientIdx !== null}
        ingredient={pickingIngredient}
        batches={pickingIngredient ? (ingredientBatches[pickingIngredient.materialId] ?? []) : []}
        loading={loadingBatches}
        onPick={(batch) => {
          if (pickingIngredientIdx === null) return;
          setReleaseForm((prev) =>
            prev.map((item, i) =>
              i === pickingIngredientIdx
                ? {
                    ...item,
                    batchLotId: batch.id,
                    batchNumber: batch.batchNumber,
                    releasedQuantity: Math.min(item.projectedQuantity, Number(batch.quantity)),
                  }
                : item
            )
          );
          setPickingIngredientIdx(null);
        }}
        onClose={() => setPickingIngredientIdx(null)}
      />

      <ConfirmationModal
        open={releaseConfirmation}
        type="submit"
        title="Release Ingredients"
        description="Release raw materials from the selected warehouse and move production order to PROCESSING status?"
        onConfirm={confirmRelease}
        onCancel={() => {
          if (!saving) setReleaseConfirmation(false);
        }}
        isLoading={saving}
        confirmText="Release Ingredients"
      />
    </>
  );
}
