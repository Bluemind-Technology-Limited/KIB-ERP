import { useMemo, useState } from 'react';
import { axiosClient } from '../../../lib/axiosClient';
import { Modal } from '../../../components/ui/Modal';
import { formatNumber, formatPercent, formatQty } from '../../../lib/format';

interface PlanItemShape {
  id: string;
  targetQuantity: number | string;
  /** Recorded output from the finishing stage — what the server reconciles against. */
  achievedQuantity?: number | string | null;
  actualYield?: number | string | null;
  bom?: { finishedSku?: { name?: string } | null; productName?: string; yieldUnit?: string } | null;
}

/** Recorded output, preferring the finishing-stage figure the server uses. */
function outputOf(item: PlanItemShape): number {
  if (item.achievedQuantity !== null && item.achievedQuantity !== undefined) {
    return Number(item.achievedQuantity);
  }
  return Number(item.actualYield ?? 0);
}

/**
 * Daily production reconciliation (SOP: planned vs achieved).
 *
 * The figures are NOT typed in here — the server recomputes them from the
 * recorded production, so this form only picks the plan and the date. Anything
 * editable here would be ignored, so there is nothing editable.
 */
export default function DailyReconciliationForm({
  planId,
  plan,
  onClose = () => {},
  onCreated,
}: {
  planId: string;
  plan?: { planNumber?: string; items?: PlanItemShape[] } | null;
  onClose?: () => void;
  onCreated?: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);

  const items: PlanItemShape[] = plan?.items ?? [];

  const { planned, achieved, variance, variancePercent } = useMemo(() => {
    const plannedTotal = items.reduce((sum, i) => sum + Number(i.targetQuantity ?? 0), 0);
    const achievedTotal = items.reduce((sum, i) => sum + outputOf(i), 0);
    const diff = achievedTotal - plannedTotal;
    return {
      planned: plannedTotal,
      achieved: achievedTotal,
      variance: diff,
      variancePercent: plannedTotal > 0 ? (diff / plannedTotal) * 100 : 0,
    };
  }, [items]);

  const handleSubmit = async () => {
    setSaving(true);
    try {
      await axiosClient.post(
        '/supervisor/daily-reconciliations',
        { productionPlanId: planId, reconciliationDate: new Date(date).toISOString() },
        { toast: { success: 'Daily reconciliation created' } }
      );
      setError('');
      onCreated?.();
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to create the reconciliation');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal onClose={onClose}>
      <div className="bg-surface rounded-xl w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto space-y-4">
        <div>
          <h2 className="text-lg font-bold text-ink">Daily Production Reconciliation</h2>
          <p className="text-xs text-ink-muted mt-1">
            {plan?.planNumber || 'Production plan'} · planned against recorded output
          </p>
        </div>

        {error && (
          <div className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white">
            {error}
          </div>
        )}

        <div className="space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
            Reconciliation date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                <th className="px-3 py-2 font-bold">Product</th>
                <th className="px-3 py-2 text-right font-bold">Planned</th>
                <th className="px-3 py-2 text-right font-bold">Output</th>
                <th className="px-3 py-2 text-right font-bold">Variance</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-ink-faint">
                    This plan has no items.
                  </td>
                </tr>
              )}
              {items.map((item) => {
                const unit = item.bom?.yieldUnit ?? '';
                const target = Number(item.targetQuantity ?? 0);
                const hasOutput = item.achievedQuantity !== null && item.achievedQuantity !== undefined;
                const output = outputOf(item);
                const diff = output - target;
                return (
                  <tr key={item.id} className="border-b border-line">
                    <td className="px-3 py-3 text-xs font-medium text-ink-2">
                      {item.bom?.finishedSku?.name ?? item.bom?.productName ?? 'Unknown'}
                    </td>
                    <td className="px-3 py-3 text-right text-xs font-medium text-ink-2">
                      {formatQty(target, unit, 2)}
                    </td>
                    <td className="px-3 py-3 text-right text-xs font-medium text-ink-2">
                      {hasOutput ? formatQty(output, unit, 2) : '—'}
                    </td>
                    <td
                      className={`px-3 py-3 text-right text-xs font-bold tabular-nums ${
                        diff < 0 ? 'text-rose-600 dark:text-rose-400' : diff > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {diff > 0 ? '+' : ''}
                      {formatNumber(diff, 2)}
                    </td>
                  </tr>
                );
              })}
              <tr className="border-t border-line bg-surface-2">
                <td className="px-3 py-3 text-xs font-bold text-ink">Total</td>
                <td className="px-3 py-3 text-right text-xs font-bold tabular-nums text-ink">{formatNumber(planned, 2)}</td>
                <td className="px-3 py-3 text-right text-xs font-bold tabular-nums text-ink">{formatNumber(achieved, 2)}</td>
                <td
                  className={`px-3 py-3 text-right text-xs font-bold tabular-nums ${
                    variance < 0 ? 'text-rose-600 dark:text-rose-400' : variance > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {variance > 0 ? '+' : ''}
                  {formatNumber(variance, 2)} ({variancePercent > 0 ? '+' : ''}
                  {formatPercent(variancePercent, 1)})
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-[10px] text-ink-faint">
          Figures come from the recorded production — they are recalculated on the server when you save,
          so what is stored is the authoritative variance.
        </p>

        <div className="flex gap-3 border-t border-line pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg bg-slate-600 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving || items.length === 0}
            className="flex-1 rounded-lg bg-[#EA4335] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:brightness-95 disabled:opacity-50"
          >
            {saving ? 'Creating…' : 'Create reconciliation'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
