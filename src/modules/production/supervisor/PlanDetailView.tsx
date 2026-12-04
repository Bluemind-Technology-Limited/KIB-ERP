import { useCallback, useEffect, useState } from 'react';
import { axiosClient } from '../../../lib/axiosClient';
import { Skeleton } from '../../../components/ui/Skeleton';
import { PageDescription } from '../../../components/ui/PageDescription';
import BatchAllocationTable from './BatchAllocationTable';
import DailyReconciliationForm from './DailyReconciliationForm';
import ReconciliationHistory from './ReconciliationHistory';
import { formatNumber, formatPercent, formatQty } from '../../../lib/format';

interface LineItem {
  id: string;
  targetQuantity: number | string;
  achievedQuantity?: number;
  groundQuantity?: number;
  carryoverAvailable?: number;
  bom?: { finishedSku?: { name?: string } | null; productName?: string; yieldUnit?: string };
}

const STATUS_BADGE: Record<string, string> = {
  DRAFT: 'bg-slate-600 text-white',
  SCHEDULED: 'bg-blue-600 text-white',
  IN_PROGRESS: 'bg-amber-600 text-white',
  COMPLETED: 'bg-emerald-600 text-white',
  CANCELLED: 'bg-rose-600 text-white',
};

export default function PlanDetailView({ planId }: { planId: string }) {
  const [planData, setPlanData] = useState<{ plan: any; executionStatus: any } | null>(null);
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showReconcile, setShowReconcile] = useState(false);

  const loadPlan = useCallback(async () => {
    if (!planId) return;
    try {
      const [supervisorRes, lineRes] = await Promise.all([
        axiosClient.get(`/supervisor/production-plans/${planId}`),
        // The line view carries the finishing output and the WIP carryover pool.
        axiosClient.get(`/production-line/plans/${planId}`),
      ]);
      setPlanData(supervisorRes.data);
      setLineItems(lineRes.data?.items ?? []);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load this plan');
    } finally {
      setLoading(false);
    }
  }, [planId]);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  if (loading) return <Skeleton className="h-96 w-full" />;

  if (error) {
    return (
      <div className="rounded-lg bg-rose-600 px-4 py-3 text-xs font-semibold text-white">{error}</div>
    );
  }

  const plan = planData?.plan;
  const executionStatus = planData?.executionStatus;
  if (!plan) return <div className="text-center text-sm text-ink-muted">Plan not found</div>;

  const allocations = (plan.items ?? []).flatMap((item: any) => item.batchMachineAllocations ?? []);
  const unitFor = (item: LineItem) => item.bom?.yieldUnit ?? '';
  const productFor = (item: LineItem) =>
    item.bom?.finishedSku?.name ?? item.bom?.productName ?? 'Unknown';

  const wipItems = lineItems.filter((i) => Number(i.carryoverAvailable ?? 0) > 0);
  const completion = Number(executionStatus?.completionPercentage ?? 0);
  const planned = Number(executionStatus?.plannedTotalQty ?? 0);
  const variance = Number(executionStatus?.variancePercentage ?? 0);

  return (
    <div className="w-full space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="tabular-nums text-xl font-bold tracking-tight text-ink">{plan.planNumber}</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                STATUS_BADGE[plan.status] ?? 'bg-slate-600 text-white'
              }`}
            >
              {plan.status.replace('_', ' ')}
            </span>
          </div>
          <PageDescription>
            Execution, WIP carryover and daily reconciliation for this plan.
          </PageDescription>
        </div>
        <button
          type="button"
          onClick={() => setShowReconcile(true)}
          className="h-9 shrink-0 rounded-lg bg-[#EA4335] px-4 text-xs font-bold text-white transition-colors hover:brightness-95"
        >
          Reconcile day
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-line bg-surface p-3">
          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Completion</p>
          <p className="text-2xl font-bold leading-tight tabular-nums text-ink">
            {formatNumber(completion, 1)}%
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3">
          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Planned qty</p>
          <p className="text-2xl font-bold leading-tight tabular-nums text-ink">
            {formatNumber(Math.round(planned))}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3">
          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Variance</p>
          <p
            className={`text-2xl font-bold leading-tight tabular-nums ${
              variance > 0
                ? 'text-rose-600 dark:text-rose-400'
                : variance < -5
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {variance > 0 ? '+' : ''}
            {formatPercent(variance, 1)}
          </p>
        </div>
      </div>

      {/* Production items */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-4 py-3">
          <h3 className="text-sm font-bold text-ink">Production items</h3>
          <p className="text-[10px] text-ink-muted">Target vs ground vs finished output.</p>
        </div>

        {lineItems.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-ink-faint">This plan has no items.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3 font-bold">Product</th>
                  <th className="px-4 py-3 font-bold">Target</th>
                  <th className="px-4 py-3 font-bold">Ground</th>
                  <th className="px-4 py-3 font-bold">Output</th>
                  <th className="px-4 py-3 text-right font-bold">Variance</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map((item) => {
                  const target = Number(item.targetQuantity ?? 0);
                  const achieved = Number(item.achievedQuantity ?? 0);
                  const diff = achieved - target;
                  return (
                    <tr key={item.id} className="border-b border-line last:border-0">
                      <td className="px-4 py-3">
                        <p className="text-[13px] font-bold text-ink">{productFor(item)}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-ink-2">
                        {formatQty(target, unitFor(item))}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-ink-2">
                        {formatNumber(Number(item.groundQuantity ?? 0), 2)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-bold text-ink">
                        {formatNumber(achieved, 2)} {unitFor(item)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tabular-nums ${
                            achieved === 0
                              ? 'bg-slate-600 text-white'
                              : diff < 0
                                ? 'bg-rose-600 text-white'
                                : diff > 0
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {diff > 0 ? '+' : ''}
                          {formatNumber(diff, 2)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* WIP carryover */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-4 py-3">
          <h3 className="text-sm font-bold text-ink">WIP carryover</h3>
          <p className="text-[10px] text-ink-muted">
            Unused output from earlier batches, carried forward until a later run draws on it.
          </p>
        </div>
        {wipItems.length === 0 ? (
          <p className="px-4 py-4 text-xs text-ink-faint">
            Nothing carried over for the products on this plan.
          </p>
        ) : (
          <table className="w-full text-left">
            <tbody>
              {wipItems.map((item) => (
                <tr key={item.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-2.5 text-xs font-semibold text-ink-2">{productFor(item)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-xs font-bold text-ink">
                    {formatQty(Number(item.carryoverAvailable ?? 0), unitFor(item), 2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <BatchAllocationTable allocations={allocations} onChanged={loadPlan} />

      <ReconciliationHistory planId={planId} />

      {showReconcile && (
        <DailyReconciliationForm
          planId={planId}
          plan={{ planNumber: plan.planNumber, items: lineItems }}
          onClose={() => setShowReconcile(false)}
        />
      )}
    </div>
  );
}
