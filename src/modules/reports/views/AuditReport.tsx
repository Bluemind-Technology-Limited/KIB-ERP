import { Fragment, useCallback, useEffect, useState } from 'react';
import { AlertCircle, ChevronDown, Download, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { axiosClient } from '../../../lib/axiosClient';
import { useAuthStore } from '../../../stores/useAuthStore';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { DetailsModal, detailDate, detailValue } from '../../../components/ui/DetailsModal';
import { ConfirmationModal } from '../../../components/ui/ConfirmationModal';
import { Modal } from '../../../components/ui/Modal';
import { Pagination } from '../../../components/ui/Pagination';
import { usePagination } from '../../../hooks/usePagination';
import { PageDescription } from '../../../components/ui/PageDescription';
import { formatNumber, formatPercent, formatQty } from '../../../lib/format';
import { exportXlsx } from '../../../lib/exportXlsx';

interface FlowItem {
  planItemId: string;
  productName: string | null;
  sku: string | null;
  unitOfMeasure: string | null;
  targetQuantity: number;
  grinding: {
    id: string;
    input: number;
    achieved: number;
    remainder: number;
    batchNumber: string | null;
    status: string;
    date: string;
    inputs: Array<{ materialId: string; batchLotId: string | null; quantity: number }>;
    remainders: Array<{ materialId: string; quantity: number; unitOfMeasure: string }>;
  } | null;
  finishing: {
    id: string;
    input: number;
    achieved: number;
    remainder: number;
    carryoverUsedQuantity: number;
    batchNumber: string | null;
    finishedBatchLotId: string | null;
    status: string;
    date: string;
  } | null;
  achievedQuantity: number | null;
  variance: number | null;
  variancePct: number | null;
  grindingYieldPct: number | null;
  finishingYieldPct: number | null;
  grindingRemainderPct: number | null;
  finishingRemainderPct: number | null;
  inspections: Array<{ id: string; result: string; batchNumber: string | null; batchStatus: string | null; inspectedAt: string | null }>;
}

interface FlowPlan {
  planId: string;
  planNumber: string;
  description: string | null;
  status: string;
  scheduledFor: string | null;
  completedAt: string | null;
  createdBy: string | null;
  items: FlowItem[];
  issue: {
    totalIngredients: number;
    issuedIngredients: number;
    ingredients: Array<{
      material: string | null;
      sku: string | null;
      required: number;
      issued: number;
      returned: number;
      unitOfMeasure: string;
      status: string;
    }>;
  };
  movements: Array<{
    id: string;
    eventType: string;
    referenceType: string | null;
    quantity: number;
    unitOfMeasure: string;
    material: string | null;
    warehouse: string | null;
    by: string | null;
    createdAt: string;
  }>;
}

interface FlowSummary {
  plans: number;
  scheduled: number;
  inProgress: number;
  completed: number;
  batches: number;
  totalTarget: number;
  totalAchieved: number;
  totalIssued: number;
  totalReturned: number;
  grindingRemainder: number;
  avgGrindingYieldPct: number | null;
  avgFinishingYieldPct: number | null;
}

interface ActivityRow {
  id: string;
  type: string;
  module: string;
  description: string;
  detail: string;
  actor: string | null;
  amount: number | null;
  /** Replaces the amount when nothing is settled yet (e.g. Pending). */
  amountLabel?: string | null;
  timestamp: string;
  referenceType: string | null;
  referenceId: string | null;
}

const statusBadge: Record<string, string> = {
  DRAFT: 'bg-slate-600 text-white',
  SCHEDULED: 'bg-blue-600 text-white',
  IN_PROGRESS: 'bg-amber-600 text-white',
  COMPLETED: 'bg-emerald-600 text-white',
  CANCELLED: 'bg-slate-600 text-white',
};

const stageStatusBadge: Record<string, string> = {
  SUBMITTED: 'bg-slate-600 text-white',
  VERIFIED: 'bg-emerald-600 text-white',
  FLAGGED: 'bg-rose-600 text-white',
};

const moduleBadge: Record<string, string> = {
  inventory: 'bg-sky-600 text-white',
  production: 'bg-amber-600 text-white',
  qa: 'bg-indigo-600 text-white',
  procurement: 'bg-emerald-600 text-white',
};

function exportActivity(rows: ActivityRow[]) {
  return exportXlsx({
    fileName: `erp-activity-${new Date().toISOString().slice(0, 10)}.xlsx`,
    sheet: 'ERP activity',
    rows,
    columns: [
      { header: 'Timestamp', width: 22, value: (r: ActivityRow) => new Date(r.timestamp).toLocaleString() },
      { header: 'Module', width: 14, value: (r: ActivityRow) => r.module },
      { header: 'Type', width: 22, value: (r: ActivityRow) => r.type },
      { header: 'Description', width: 46, value: (r: ActivityRow) => r.description },
      { header: 'Detail', width: 42, value: (r: ActivityRow) => r.detail },
      { header: 'Actor', width: 20, value: (r: ActivityRow) => r.actor ?? '—' },
      {
        header: 'Amount',
        width: 12,
        value: (r: ActivityRow) => r.amountLabel ?? (r.amount === null ? '' : String(r.amount)),
      },
      {
        header: 'Reference',
        width: 28,
        value: (r: ActivityRow) => `${r.referenceType ?? ''} ${r.referenceId ?? ''}`.trim(),
      },
    ],
  });
}

export default function AuditReport() {
  const user = useAuthStore((state) => state.user);
  const canApprove = ['SUPER_ADMIN', 'PRODUCTION_MANAGER'].includes(user?.role ?? '');

  const [tab, setTab] = useState<'flow' | 'activity'>('flow');
  const [filters, setFilters] = useState({ dateFrom: '', dateTo: '', entity: '' });
  const [applied, setApplied] = useState(filters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [flow, setFlow] = useState<{ rows: FlowPlan[]; summary: FlowSummary } | null>(null);
  const [activity, setActivity] = useState<{ rows: ActivityRow[]; summary: { total: number; byModule: Record<string, number> } } | null>(null);
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [viewing, setViewing] = useState<ActivityRow | null>(null);
  const [pendingStatusAction, setPendingStatusAction] = useState<{
    recordId: string;
    status: 'VERIFIED' | 'FLAGGED';
    label: string;
  } | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const flowPager = usePagination(flow?.rows ?? [], 'flowPage');
  const activityPager = usePagination(activity?.rows ?? [], 'activityPage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [flowRes, actRes] = await Promise.all([
        axiosClient.get('/reports/production-flow', {
          params: { dateFrom: applied.dateFrom || undefined, dateTo: applied.dateTo || undefined, limit: 200 },
        }),
        axiosClient.get('/reports/erp-activity', {
          params: {
            dateFrom: applied.dateFrom || undefined,
            dateTo: applied.dateTo || undefined,
            entity: applied.entity || undefined,
            limit: 500,
          },
        }),
      ]);
      setFlow(flowRes.data);
      setActivity(actRes.data);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load the audit report');
    } finally {
      setLoading(false);
    }
  }, [applied]);

  useEffect(() => {
    load();
  }, [load]);

  const setRecordStatus = async (recordId: string, status: 'VERIFIED' | 'FLAGGED') => {
    setUpdatingStatus(true);
    try {
      await axiosClient.patch(`/production-line/stage-records/${recordId}/status`, { status });
      await load();
      setPendingStatusAction(null);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to update the stage record');
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="mx-auto w-full space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink">Audit &amp; Report</h2>
          <PageDescription>The whole production flow and every ERP activity in a date range.</PageDescription>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilterModal(true)}
            className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 h-9 text-xs font-semibold text-ink-2 hover:bg-surface-2"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
            {(applied.dateFrom || applied.dateTo || applied.entity) && (
              <span className="h-1.5 w-1.5 rounded-full bg-[#EA4335]" />
            )}
          </button>
          <button
            onClick={() => void exportActivity(activity?.rows ?? [])}
            disabled={!activity || activity.rows.length === 0}
            className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 h-9 text-xs font-semibold text-ink-2 hover:bg-surface-2 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" /> Export XLSX
          </button>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 h-9 text-xs font-semibold text-ink-2 hover:bg-surface-2 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-600 dark:border-0 dark:bg-rose-950 dark:text-rose-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="flex w-fit items-center gap-1 rounded-lg border border-line bg-surface p-1">
        <button
          onClick={() => setTab('flow')}
          className={`px-3 h-7 rounded-md text-[10px] font-semibold ${tab === 'flow' ? 'bg-[#EA4335] text-white' : 'text-ink-muted hover:bg-surface-2'}`}
        >
          Production flow ({formatNumber(flow?.rows.length ?? 0)})
        </button>
        <button
          onClick={() => setTab('activity')}
          className={`px-3 h-7 rounded-md text-[10px] font-semibold ${tab === 'activity' ? 'bg-[#EA4335] text-white' : 'text-ink-muted hover:bg-surface-2'}`}
        >
          ERP activity ({formatNumber(activity?.rows.length ?? 0)})
        </button>
      </div>

      {loading ? (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <TableSkeleton cols={6} rows={6} />
        </div>
      ) : tab === 'flow' ? (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          {(flow?.rows.length ?? 0) === 0 ? (
            <EmptyState title="No production plans in range." hint="Adjust the date filters." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                    <th className="px-4 py-3 font-bold">Plan</th>
                    <th className="px-4 py-3 font-bold">Products</th>
                    <th className="px-4 py-3 font-bold">Issued</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="w-10 px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {flowPager.pageItems.map((plan) => {
                    const isOpen = expandedPlan === plan.planId;
                    return (
                      <Fragment key={plan.planId}>
                        <tr
                          onClick={() => setExpandedPlan(isOpen ? null : plan.planId)}
                          className="cursor-pointer border-b border-line transition-colors hover:bg-surface-2/60"
                        >
                          <td className="px-4 py-3">
                            <p className="text-[13px] font-bold text-ink leading-tight">{plan.planNumber}</p>
                            <p className="mt-0.5 text-[10px] text-ink-faint">
                              {plan.createdBy ?? '—'}
                              {plan.scheduledFor
                                ? ` · ${new Date(plan.scheduledFor).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}`
                                : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-[11px] font-medium text-ink-muted">
                            {formatNumber(plan.items.length)} product(s)
                          </td>
                          <td className="px-4 py-3 text-[11px] font-medium text-ink-muted">
                            {formatNumber(plan.issue.issuedIngredients)}/{formatNumber(plan.issue.totalIngredients)} issued
                          </td>
                          <td className="px-4 py-3">
                            <span className={`rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusBadge[plan.status] ?? statusBadge.DRAFT}`}>
                              {plan.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <ChevronDown className={`inline-block h-4 w-4 text-ink-faint transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                          </td>
                        </tr>
                        <tr className="border-b border-line last:border-0">
                          <td colSpan={5} className="p-0">
                            <div
                              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                                isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                              }`}
                            >
                              <div className="overflow-hidden">
                                <div className="space-y-4 bg-surface-2/20 px-4 py-4">
                      {/* Items flow */}
                      <div className="overflow-x-auto rounded-lg border border-line">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                              <th className="px-3 py-2 font-bold">Product</th>
                              <th className="px-3 py-2 font-bold">Target</th>
                              <th className="px-3 py-2 font-bold">Ground</th>
                              <th className="px-3 py-2 font-bold">Achieved</th>
                              <th className="px-3 py-2 font-bold">Yield</th>
                              <th className="px-3 py-2 font-bold">Variance</th>
                              <th className="px-3 py-2 font-bold">QA</th>
                            </tr>
                          </thead>
                          <tbody>
                            {plan.items.map((item) => (
                              <tr key={item.planItemId} className="border-b border-line last:border-0">
                                <td className="px-3 py-2">
                                  <p className="text-[12px] font-bold text-ink">{item.productName ?? '—'}</p>
                                  <p className="text-[10px] tabular-nums text-ink-faint">{item.sku ?? ''}</p>
                                </td>
                                <td className="px-3 py-2 text-[11px] text-ink-muted">{formatNumber(item.targetQuantity)}</td>
                                <td className="px-3 py-2 text-[11px] text-ink-muted">
                                  {item.grinding ? `${formatNumber(item.grinding.achieved)} / in ${formatNumber(item.grinding.input)}` : '—'}
                                </td>
                                <td className="px-3 py-2 text-[11px] text-ink-muted">
                                  {item.achievedQuantity == null ? '—' : formatNumber(item.achievedQuantity)}
                                </td>
                                <td className="px-3 py-2 text-[10px] text-ink-muted">
                                  {item.grindingYieldPct !== null && (
                                    <span>g {formatPercent(item.grindingYieldPct)}</span>
                                  )}
                                  {item.grindingYieldPct !== null && item.finishingYieldPct !== null && ' · '}
                                  {item.finishingYieldPct !== null && (
                                    <span>f {formatPercent(item.finishingYieldPct)}</span>
                                  )}
                                  {item.grindingYieldPct === null && item.finishingYieldPct === null && '—'}
                                </td>
                                <td className="px-3 py-2 text-[11px]">
                                  {item.variance === null ? (
                                    <span className="text-ink-faint">—</span>
                                  ) : (
                                    <span className={item.variance < 0 ? 'font-semibold text-rose-600 dark:text-rose-300' : 'font-semibold text-emerald-700 dark:text-emerald-300'}>
                                      {item.variance > 0 ? '+' : ''}
                                      {formatNumber(item.variance)} ({formatPercent(item.variancePct)})
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2">
                                  {item.inspections.length === 0 ? (
                                    <span className="text-[10px] text-ink-faint">—</span>
                                  ) : (
                                    item.inspections.map((ins) => (
                                      <span
                                        key={ins.id}
                                        className={`mr-1 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                                          ins.result === 'PASSED'
                                            ? 'bg-emerald-600 text-white'
                                            : ins.result === 'FAILED'
                                              ? 'bg-rose-600 text-white'
                                              : 'bg-slate-600 text-white'
                                        }`}
                                      >
                                        {ins.result}
                                      </span>
                                    ))
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {canApprove && (
                        <div className="rounded-lg border border-line p-3">
                          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                            Stage sign-off
                          </p>
                          <div className="space-y-1.5">
                            {plan.items
                              .flatMap((item) => {
                                const rows: Array<{ id: string; label: string; status: string; yieldPct: number | null }> = [];
                                if (item.grinding) {
                                  rows.push({
                                    id: item.grinding.id,
                                    label: `${item.productName ?? ''} · Grinding`,
                                    status: item.grinding.status,
                                    yieldPct: item.grindingYieldPct,
                                  });
                                }
                                if (item.finishing) {
                                  rows.push({
                                    id: item.finishing.id,
                                    label: `${item.productName ?? ''} · Finishing`,
                                    status: item.finishing.status,
                                    yieldPct: item.finishingYieldPct,
                                  });
                                }
                                return rows;
                              })
                              .map((rec) => (
                                <div key={rec.id} className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[10px] text-ink-muted">
                                    {rec.label}
                                    {rec.yieldPct !== null ? ` · yield ${formatPercent(rec.yieldPct)}` : ''}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <span className={`rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${stageStatusBadge[rec.status] ?? stageStatusBadge.SUBMITTED}`}>
                                      {rec.status}
                                    </span>
                                    <button
                                      onClick={() => setPendingStatusAction({ recordId: rec.id, status: 'VERIFIED', label: rec.label })}
                                      className="h-6 rounded-md bg-emerald-600 px-2.5 text-[10px] font-semibold text-white transition-colors hover:bg-emerald-700"
                                    >
                                      Verify
                                    </button>
                                    <button
                                      onClick={() => setPendingStatusAction({ recordId: rec.id, status: 'FLAGGED', label: rec.label })}
                                      className="h-6 rounded-md bg-rose-600 px-2.5 text-[10px] font-semibold text-white transition-colors hover:bg-rose-700"
                                    >
                                      Flag
                                    </button>
                                  </div>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}

                      {/* Issue */}
                      <div className="rounded-lg border border-line p-3">
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                          Ingredient issue
                        </p>
                        <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
                          {plan.issue.ingredients.map((ing, idx) => (
                            <div key={`${ing.sku}-${idx}`} className="flex items-center justify-between text-[10px]">
                              <span className="truncate text-ink-muted">{ing.material ?? ing.sku}</span>
                              <span className="ml-2 shrink-0 tabular-nums text-ink-muted">
                                req {formatNumber(ing.required)} · iss {formatNumber(ing.issued)}
                                {ing.returned > 0 && <span className="text-amber-600 dark:text-amber-300"> · ret {formatNumber(ing.returned)}</span>}
                              </span>
                            </div>
                          ))}
                          {plan.issue.ingredients.length === 0 && (
                            <p className="text-[10px] text-ink-faint">No aggregated ingredients.</p>
                          )}
                        </div>
                      </div>

                      {/* Movements */}
                      {plan.movements.length > 0 && (
                        <div className="overflow-x-auto rounded-lg border border-line">
                          <div className="border-b border-line px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                            Ledger movements
                          </div>
                          <table className="w-full text-left">
                            <tbody>
                              {plan.movements.map((m) => (
                                <tr key={m.id} className="border-b border-line last:border-0">
                                  <td className="px-3 py-1.5 text-[10px] text-ink-muted">
                                    {new Date(m.createdAt).toLocaleDateString()}
                                  </td>
                                  <td className="px-3 py-1.5 text-[10px] font-semibold text-ink-muted">
                                    {m.referenceType}
                                  </td>
                                  <td className="px-3 py-1.5 text-[10px] text-ink-muted">{m.material ?? '—'}</td>
                                  <td className="px-3 py-1.5 text-[10px] tabular-nums text-ink-muted">
                                    {formatQty(m.quantity, m.unitOfMeasure)}
                                  </td>
                                  <td className="px-3 py-1.5 text-[10px] text-ink-faint">{m.warehouse ?? '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
              <Pagination
                page={flowPager.page}
                totalPages={flowPager.totalPages}
                total={flowPager.total}
                onChange={flowPager.setPage}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {activity?.summary && (
            <p className="text-[11px] text-ink-faint">
              <span className="font-bold text-ink">{formatNumber(activity.summary.total)}</span> events in range
              {Object.entries(activity.summary.byModule).map(([mod, count]) => (
                <span key={mod}>
                  {' · '}
                  <span className="capitalize">{mod}</span>{' '}
                  <span className="font-semibold text-ink-muted">{formatNumber(count)}</span>
                </span>
              ))}
            </p>
          )}

          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            {!activity || activity.rows.length === 0 ? (
              <EmptyState title="No ERP activity in range." hint="Adjust the filters." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                      <th className="px-4 py-3 font-bold">When</th>
                      <th className="px-4 py-3 font-bold">Module</th>
                      <th className="px-4 py-3 font-bold">Event</th>
                      <th className="px-4 py-3 font-bold">Description</th>
                      <th className="px-4 py-3 font-bold">Actor</th>
                      <th className="px-4 py-3 text-right font-bold">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activityPager.pageItems.map((r) => {
                      const when = new Date(r.timestamp);
                      return (
                        <tr
                          key={`${r.type}-${r.id}`}
                          onClick={() => setViewing(r)}
                          className="cursor-pointer border-b border-line transition-colors hover:bg-surface-2/50"
                        >
                          <td className="whitespace-nowrap px-4 py-3">
                            <p className="text-[11px] font-semibold text-ink-2">
                              {when.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}
                            </p>
                            <p className="mt-0.5 text-[10px] text-ink-faint">
                              {when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${moduleBadge[r.module] ?? 'bg-slate-600 text-white'}`}>
                              {r.module}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[11px] font-semibold text-ink-2">{r.type}</td>
                          <td className="px-4 py-3">
                            <div className="max-w-[280px] truncate text-[11px] text-ink-muted" title={r.description}>
                              {r.description}
                            </div>
                            {r.detail && (
                              <div className="max-w-[280px] truncate text-[10px] text-ink-faint" title={r.detail}>
                                {r.detail}
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-[11px] text-ink-muted">{r.actor ?? '—'}</td>
                          <td className="px-4 py-3 text-right text-[11px] tabular-nums text-ink-muted">
                            {r.amountLabel ?? (r.amount === null ? '—' : formatNumber(r.amount))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <Pagination
                  page={activityPager.page}
                  totalPages={activityPager.totalPages}
                  total={activityPager.total}
                  onChange={activityPager.setPage}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {showFilterModal && (
        <Modal onClose={() => setShowFilterModal(false)}>
          <div className="w-full max-w-md space-y-4 rounded-xl bg-surface p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-ink">Filter Audit &amp; Report</h3>
              <button type="button" onClick={() => setShowFilterModal(false)} className="text-ink-faint hover:text-ink-muted">✕</button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">From</label>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
                  className="h-9 w-full rounded-lg border border-line px-2 text-xs focus:outline-none focus:border-[#EA4335]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">To</label>
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
                  className="h-9 w-full rounded-lg border border-line px-2 text-xs focus:outline-none focus:border-[#EA4335]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">Module</label>
                <select
                  value={filters.entity}
                  onChange={(e) => setFilters({ ...filters, entity: e.target.value })}
                  className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs focus:outline-none focus:border-[#EA4335]"
                >
                  <option value="">All</option>
                  <option value="inventory">Inventory</option>
                  <option value="production">Production</option>
                  <option value="qa">Quality</option>
                  <option value="procurement">Procurement</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <button
                type="button"
                onClick={() => {
                  const cleared = { dateFrom: '', dateTo: '', entity: '' };
                  setFilters(cleared);
                  setApplied(cleared);
                  setShowFilterModal(false);
                }}
                className="h-9 rounded-lg border border-line px-3 text-xs font-semibold text-ink-muted hover:bg-surface-2"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  setApplied(filters);
                  setShowFilterModal(false);
                }}
                className="h-9 rounded-lg bg-[#EA4335] px-4 text-xs font-semibold text-white hover:bg-[#d3362a]"
              >
                Apply
              </button>
            </div>
          </div>
        </Modal>
      )}

      {pendingStatusAction && (
        <ConfirmationModal
          type={pendingStatusAction.status === 'FLAGGED' ? 'delete' : 'update'}
          title={pendingStatusAction.status === 'VERIFIED' ? 'Verify Stage Record' : 'Flag Stage Record'}
          description={`Are you sure you want to mark "${pendingStatusAction.label}" as ${pendingStatusAction.status}?`}
          confirmText={pendingStatusAction.status === 'VERIFIED' ? 'Verify' : 'Flag'}
          onConfirm={() => setRecordStatus(pendingStatusAction.recordId, pendingStatusAction.status)}
          onCancel={() => setPendingStatusAction(null)}
          isLoading={updatingStatus}
        />
      )}

      {viewing && (
        <DetailsModal
          title={viewing.type}
          subtitle={viewing.description}
          status={{
            label: viewing.module,
            className: moduleBadge[viewing.module] ?? 'bg-slate-600 text-white',
          }}
          onClose={() => setViewing(null)}
          sections={[
            {
              title: 'Event',
              fields: [
                { label: 'Module', value: detailValue(viewing.module) },
                { label: 'Event type', value: detailValue(viewing.type) },
                { label: 'Timestamp', value: detailDate(viewing.timestamp, true) },
                { label: 'Actor', value: detailValue(viewing.actor) },
              ],
            },
            {
              title: 'Description',
              fields: [
                { label: 'Description', value: detailValue(viewing.description), wide: true },
                { label: 'Detail', value: detailValue(viewing.detail), wide: true },
              ],
            },
            {
              title: 'Reference',
              fields: [
                { label: 'Reference type', value: detailValue(viewing.referenceType) },
                { label: 'Reference ID', value: <span className="tabular-nums text-[10px]">{detailValue(viewing.referenceId)}</span> },
                { label: 'Amount', value: viewing.amountLabel ?? (viewing.amount === null ? '—' : formatNumber(viewing.amount)) },
                { label: 'Event ID', value: <span className="tabular-nums text-[10px]">{detailValue(viewing.id)}</span> },
              ],
            },
          ]}
        />
      )}
    </div>
  );
}
