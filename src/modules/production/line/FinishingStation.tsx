import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, Loader, RefreshCw, X } from 'lucide-react';
import { axiosClient } from '../../../lib/axiosClient';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Modal } from '../../../components/ui/Modal';
import { FormModal } from '../../../components/ui/FormModal';
import { PageDescription } from '../../../components/ui/PageDescription';
import { toast } from '../../../stores/useToastStore';
import { formatNumber, formatQty } from '../../../lib/format';

interface PlanItem {
  id: string;
  sequence: number;
  targetQuantity: string | number;
  bom: { productName: string; yieldUnit?: string | null; finishedSku?: { name: string; sku: string } | null; expectedYield?: string | number | null };
  grindingRecord?: { achievedQuantity: string | number } | null;
  finishingRecord?: { achievedQuantity: string | number; batchNumber?: string | null } | null;
  expectedBatches?: number;
  /** Finished units the batch target should produce (batches × yield). */
  expectedOutput?: number;
  groundQuantity?: number;
  /** Ground output converted to the finished unit (batches × yield). */
  groundedOutput?: number;
  receivedQuantity?: number;
  achievedQuantity?: number;
  rejectedQuantity?: number;
  finishingOutstanding?: number;
  variance?: number;
  stationStatus?: string;
  carryoverAvailable?: number;
}

interface Plan {
  id: string;
  planNumber: string;
  status: string;
  scheduledFor?: string | null;
  items: PlanItem[];
  progress: { finishing: { totalItems: number; done: number; complete: boolean } };
}

interface FormState {
  /** Ground material received from the grinding station. */
  receivedQuantity: string;
  /** Gross finished output produced. */
  achievedQuantity: string;
  /** Rejected/lost output, subtracted from the achieved quantity. */
  rejectedQuantity: string;
  warehouseId: string;
  productionDate: string;
  remarks: string;
}

interface HistoryRecord {
  id: string;
  planNumber: string | null;
  product: string;
  unit: string;
  receivedQuantity: number | null;
  achievedQuantity: number;
  rejectedQuantity: number;
  batchNumber: string | null;
  warehouseName: string | null;
  recordedByName: string | null;
  recordedAt: string;
  productionDate: string;
}

const today = () => new Date().toISOString().slice(0, 10);

const planStatusBadge: Record<string, string> = {
  SCHEDULED: 'bg-slate-600 text-white',
  IN_PROGRESS: 'bg-amber-600 text-white',
  COMPLETED: 'bg-emerald-600 text-white',
};

function apiError(err: any, fallback: string) {
  return err?.response?.data?.error || err?.message || fallback;
}

export default function FinishingStation() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [warehouses, setWarehouses] = useState<{ id: string; name: string }[]>([]);
  const [forms, setForms] = useState<Record<string, FormState>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  /** The batch whose finishing record is being entered in the modal. */
  const [recordTarget, setRecordTarget] = useState<{ plan: Plan; item: PlanItem } | null>(null);
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [closeTarget, setCloseTarget] = useState<Plan | null>(null);
  const [closeReason, setCloseReason] = useState('');
  const [closing, setClosing] = useState(false);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  /** Which history day is expanded (one at a time). */
  const [openHistoryDay, setOpenHistoryDay] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setHistoryLoading(true);
    try {
      const [queueRes, whRes, historyRes] = await Promise.all([
        axiosClient.get('/production-line/queue', { params: { station: 'FINISHING' } }),
        // Finished goods can only go into a warehouse marked FINISHED.
        axiosClient.get('/master-data/warehouses', { params: { identifier: 'FINISHED' } }),
        axiosClient.get('/production-line/records', {
          params: { stage: 'FINISHING', limit: 200 },
        }),
      ]);
      setPlans(queueRes.data.plans || []);
      setWarehouses(whRes.data.warehouses || []);
      setHistory(historyRes.data.records || []);
      setError('');
    } catch (err: any) {
      setError(apiError(err, 'Failed to load the finishing queue'));
    } finally {
      setLoading(false);
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** Recorded output grouped by the day it was entered. */
  const historyDays = useMemo(() => {
    const byDate = new Map<
      string,
      { key: string; label: string; records: HistoryRecord[]; achieved: number }
    >();

    for (const record of history) {
      const raw = new Date(record.recordedAt);
      const key = `${raw.getFullYear()}-${String(raw.getMonth() + 1).padStart(2, '0')}-${String(
        raw.getDate()
      ).padStart(2, '0')}`;

      let day = byDate.get(key);
      if (!day) {
        day = { key, label: raw.toLocaleDateString(), records: [], achieved: 0 };
        byDate.set(key, day);
      }
      day.records.push(record);
      day.achieved += Number(record.achievedQuantity ?? 0);
    }

    return [...byDate.values()].sort((a, b) => b.key.localeCompare(a.key));
  }, [history]);

  const openPlan = (plan: Plan) => {
    setExpandedId((current) => (current === plan.id ? null : plan.id));
  };

  const openRecord = (plan: Plan, item: PlanItem) => {
    setRecordTarget({ plan, item });
    setError('');

    // Defaults: what grinding handed over, and no more finished output than that.
    const received = Number(
      item.groundedOutput ?? item.groundQuantity ?? item.expectedOutput ?? 0
    );
    const outstanding = Number(
      item.finishingOutstanding ?? item.expectedOutput ?? item.targetQuantity ?? 0
    );
    const achievedDefault = received > 0 ? Math.min(outstanding, received) : outstanding;
    // One finished-goods warehouse means there is nothing to choose.
    const onlyWarehouse = warehouses.length === 1 ? warehouses[0].id : '';

    if (warehouses.length === 0) {
      toast.warning(
        'No finished-goods warehouse yet. Set a warehouse\u2019s \u201cHolds\u201d value to Finished in Master Data \u2192 Warehouses.'
      );
    }

    setForms({
      [item.id]: {
        receivedQuantity: String(received > 0 ? received : ''),
        achievedQuantity: String(achievedDefault > 0 ? achievedDefault : ''),
        rejectedQuantity: '',
        warehouseId: onlyWarehouse,
        productionDate: today(),
        remarks: '',
      },
    });
  };

  const update = (id: string, patch: Partial<FormState>) =>
    setForms((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const closeOutstanding = async () => {
    if (!closeTarget) return;
    if (!closeReason.trim()) {
      setError('Enter a reason for closing the outstanding production quantity.');
      return;
    }
    setClosing(true);
    try {
      await axiosClient.post(`/production-line/plans/${closeTarget.id}/close-outstanding`, {
        reason: closeReason.trim(),
      });
      setCloseTarget(null);
      setCloseReason('');
      setError('');
      await load();
    } catch (err: any) {
      setError(apiError(err, 'Failed to close outstanding production'));
    } finally {
      setClosing(false);
    }
  };

  const submit = async (plan: Plan, item: PlanItem) => {
    const form = forms[item.id];
    if (!form) return;
    setError('');

    if (!form.warehouseId) {
      setError('Select the warehouse that receives the finished goods.');
      return;
    }

    const received = Number(form.receivedQuantity);
    const achieved = Number(form.achievedQuantity);
    const rejected = Number(form.rejectedQuantity || 0);
    if (!Number.isFinite(received) || received < 0 || !Number.isFinite(achieved) || achieved < 0) {
      setError('Received and achieved quantities must be zero or greater.');
      return;
    }
    if (!Number.isFinite(rejected) || rejected < 0) {
      setError('Rejected quantity cannot be negative.');
      return;
    }
    if (achieved > received) {
      setError(
        `Achieved cannot be more than received (${formatNumber(received)} ${item.bom?.yieldUnit || 'units'}).`
      );
      return;
    }

    setBusyItem(item.id);
    try {
      await axiosClient.post(`/production-line/plans/${plan.id}/items/${item.id}/finishing`, {
        receivedQuantity: Number(form.receivedQuantity),
        achievedQuantity: Number(form.achievedQuantity),
        rejectedQuantity: form.rejectedQuantity ? Number(form.rejectedQuantity) : 0,
        warehouseId: form.warehouseId,
        productionDate: form.productionDate,
        remarks: form.remarks || undefined,
      });
      await load();
      setRecordTarget(null);
    } catch (err: any) {
      setError(apiError(err, 'Failed to record finished output'));
    } finally {
      setBusyItem(null);
    }
  };

  return (
    <div className="mx-auto w-full space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink">Production Station</h2>
          <PageDescription>Required finished-goods output per batch. Record what you achieved and any unused ground batches.</PageDescription>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 h-9 text-xs font-semibold text-ink-2 hover:bg-surface-2 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg bg-rose-600 px-4 py-3 text-xs font-semibold leading-relaxed text-white"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-line bg-surface p-4">
              <Skeleton className="mb-3 h-4 w-48" />
              <Skeleton className="h-3 w-full" />
            </div>
          ))}
        </div>
      ) : plans.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface">
          <EmptyState
            title="Nothing awaiting finishing"
            hint="Batches appear here once the grinding station has recorded them."
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className={expandedId ? 'hidden' : undefined}>
                <tr className="border-b border-line text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                  <th className="px-4 py-3 font-bold">Production order</th>
                  <th className="px-4 py-3 font-bold">Products</th>
                  <th className="px-4 py-3 text-right font-bold">Batches</th>
                  <th className="px-4 py-3 text-right font-bold">Expected output</th>
                  <th className="px-4 py-3 text-right font-bold">Finished</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 text-right font-bold">Action</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((plan) => {
                  const isOpen = expandedId === plan.id;
                  const ready = plan.items.filter(
                    (i) =>
                      Number(i.groundQuantity ?? 0) > 0 &&
                      Number(i.finishingOutstanding ?? i.expectedOutput ?? i.targetQuantity ?? 0) > 0.0001
                  );
                  const blocked =
                    plan.status === 'SCHEDULED' ||
                    !plan.items.some((item) => Number(item.groundQuantity ?? 0) > 0.0001);
                  const yieldUnit = plan.items[0]?.bom?.yieldUnit ?? '';
                  const products = [
                    ...new Set(
                      plan.items.map(
                        (item) => item.bom?.finishedSku?.name ?? item.bom?.productName ?? 'Product'
                      )
                    ),
                  ];
                  const batches = plan.items.reduce(
                    (sum, item) => sum + Number(item.expectedBatches ?? 0),
                    0
                  );
                  const expectedOutput = plan.items.reduce(
                    (sum, item) => sum + Number(item.expectedOutput ?? 0),
                    0
                  );
                  const finished = plan.items.reduce(
                    (sum, item) => sum + Number(item.achievedQuantity ?? 0),
                    0
                  );

                  return (
                    <Fragment key={plan.id}>
                      {!isOpen && (
                        <tr
                          onClick={() => openPlan(plan)}
                          className="cursor-pointer border-b border-line/60 transition-colors hover:bg-surface-2"
                        >
                          <td className="px-4 py-3">
                            <p className="text-[13px] font-bold text-ink">{plan.planNumber}</p>
                            <p className="text-[10px] text-ink-faint">
                              {plan.scheduledFor
                                ? new Date(plan.scheduledFor).toLocaleDateString()
                                : `${formatNumber(plan.items.length)} item(s)`}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-[11px] text-ink-muted">{products.join(', ')}</td>
                          <td className="px-4 py-3 text-right text-[11px] font-semibold text-ink-2">
                            {formatNumber(batches)}
                          </td>
                          <td className="px-4 py-3 text-right text-[11px] text-ink-muted">
                            {formatNumber(expectedOutput)} {yieldUnit}
                          </td>
                          <td className="px-4 py-3 text-right text-[11px] text-ink-muted">
                            {formatNumber(finished)} {yieldUnit}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                                planStatusBadge[plan.status] ?? 'bg-slate-600 text-white'
                              }`}
                            >
                              {plan.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                              View
                              <ChevronDown className="h-3.5 w-3.5" />
                            </span>
                          </td>
                        </tr>
                      )}
                      <tr className="border-b border-line/60 last:border-0">
                        <td colSpan={7} className="p-0">
                          <div
                            aria-hidden={!isOpen}
                            inert={!isOpen}
                            className={`grid transition-all duration-300 ease-out ${
                              isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                            }`}
                          >
                            <div className="overflow-hidden">
                              <div
                                className={`space-y-3 border-t border-line bg-surface-2/40 px-4 py-4 ${
                                  blocked ? 'pointer-events-none opacity-60' : ''
                                }`}
                              >
                    {(plan.status === 'SCHEDULED' ||
                      !plan.items.some((item) => Number(item.groundQuantity ?? 0) > 0.0001)) && (
                      <div className="rounded-lg bg-amber-600 px-3 py-2 text-[10px] font-bold text-white">
                        {plan.status === 'SCHEDULED'
                          ? 'Waiting for the Ingredients Station to release the ingredients.'
                          : 'Waiting for the Grinding Station to hand over ground material.'}
                      </div>
                    )}
                    {/* Production dashboard — expected vs finished */}
                    <div className="overflow-hidden rounded-lg border border-line">
                      <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-2/70 px-3 py-2">
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                            Production
                          </p>
                          <p className="truncate text-[10px] text-ink-faint">
                            {plan.planNumber} · {products.join(', ')} · {formatNumber(batches)} batches
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {plan.items.some(
                            (item) => Number(item.finishingOutstanding ?? 0) > 0.0001
                          ) && (
                            <button
                              type="button"
                              onClick={() => {
                                setCloseTarget(plan);
                                setCloseReason('');
                                setError('');
                              }}
                              className="rounded-md bg-amber-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-amber-700"
                            >
                              Close outstanding
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openPlan(plan)}
                            className="rounded-md bg-slate-700 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-slate-800"
                          >
                            Hide
                          </button>
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="border-b border-line text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                              <th className="px-3 py-2 font-semibold">Product</th>
                              <th className="px-3 py-2 text-right font-semibold">Expected batches</th>
                              <th className="px-3 py-2 font-semibold">Expected finished</th>
                              <th className="px-3 py-2 font-semibold">Received from grinding</th>
                              <th className="px-3 py-2 font-semibold">Actual finished</th>
                              <th className="px-3 py-2 font-semibold">Variance</th>
                              <th className="px-3 py-2 font-semibold">Outstanding</th>
                              <th className="px-3 py-2 font-semibold">Status</th>
                              <th className="px-3 py-2 text-right font-semibold">Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {plan.items.map((item) => (
                              <tr key={item.id} className="border-b border-line last:border-0">
                                <td className="px-3 py-2 text-[11px] font-semibold text-ink-2">
                                  {item.bom?.finishedSku?.name ?? item.bom?.productName}
                                </td>
                                <td className="px-3 py-2 text-right text-[11px] font-semibold text-ink-muted">
                                  {formatNumber(item.expectedBatches ?? 0)}
                                </td>
                                <td className="px-3 py-2 text-[11px] text-ink-muted">
                                  {formatQty(item.expectedOutput ?? item.targetQuantity, item.bom?.yieldUnit)}
                                </td>
                                <td className="px-3 py-2 text-[11px] text-ink-muted">
                                  {formatQty(item.groundedOutput ?? 0, item.bom?.yieldUnit)}
                                </td>
                                <td className="px-3 py-2 text-[11px] font-semibold text-ink-2">
                                  {formatQty(item.achievedQuantity ?? 0, item.bom?.yieldUnit)}
                                </td>
                                <td className={`px-3 py-2 text-[11px] font-bold ${Number(item.variance ?? 0) < 0 ? 'text-amber-600 dark:text-amber-300' : Number(item.variance ?? 0) > 0 ? 'text-blue-600 dark:text-blue-300' : 'text-emerald-600 dark:text-emerald-300'}`}>
                                  {Number(item.variance ?? 0) > 0 ? '+' : ''}
                                  {formatQty(item.variance ?? 0, item.bom?.yieldUnit)}
                                </td>
                                <td className={`px-3 py-2 text-[11px] font-bold ${Number(item.finishingOutstanding ?? 0) > 0.0001 ? 'text-amber-600 dark:text-amber-300' : 'text-emerald-600 dark:text-emerald-300'}`}>
                                  {formatQty(item.finishingOutstanding ?? 0, item.bom?.yieldUnit)}
                                </td>
                                <td className="px-3 py-2">
                                  <span
                                    className={`rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                                      item.stationStatus === 'COMPLETED'
                                        ? 'bg-emerald-600 text-white'
                                        : item.stationStatus === 'IN_PROGRESS'
                                          ? 'bg-amber-600 text-white'
                                          : 'bg-slate-600 text-white'
                                    }`}
                                  >
                                    {item.stationStatus ?? 'PENDING'}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-right">
                                  {Number(item.groundQuantity ?? 0) > 0 &&
                                  Number(item.finishingOutstanding ?? 0) > 0.0001 ? (
                                    <button
                                      type="button"
                                      onClick={() => openRecord(plan, item)}
                                      className="rounded-md bg-[#EA4335] px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-[#d3362a]"
                                    >
                                      Record
                                    </button>
                                  ) : (
                                    <span className="text-[10px] text-ink-faint">—</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    {ready.length === 0 && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-semibold text-white"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>Nothing left to finish for this plan.</span>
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
          </div>
        </div>
      )}

      {/* Production history — every recorded finished-output line, by day */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <p className="text-[11px] font-bold text-ink">Production history</p>
            <p className="text-[10px] text-ink-faint">
              Every finished-output record, grouped by the day it was entered.
            </p>
          </div>
          <span className="text-[9px] font-semibold text-ink-faint">
            {formatNumber(history.length)} record(s)
          </span>
        </div>

        {historyLoading ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ) : history.length === 0 ? (
          <EmptyState
            title="No finished output yet"
            hint="Records appear here as soon as the station logs achieved output."
          />
        ) : (
          <div className="divide-y divide-line">
            {historyDays.map((day) => {
              const isOpen = openHistoryDay === day.key;
              return (
                <div key={day.key}>
                  <button
                    type="button"
                    onClick={() => setOpenHistoryDay(isOpen ? null : day.key)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-ink">{day.label}</p>
                      <p className="text-[10px] text-ink-faint">
                        {formatNumber(day.records.length)} record(s) ·{' '}
                        {formatNumber(day.achieved)} finished
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                      {isOpen ? 'Hide' : 'View'}
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-300 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="overflow-x-auto border-t border-line">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b border-line text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                            <th className="px-4 py-2 font-bold">Time</th>
                            <th className="px-4 py-2 font-bold">Order</th>
                            <th className="px-4 py-2 font-bold">Product</th>
                            <th className="px-4 py-2 text-right font-bold">Received</th>
                            <th className="px-4 py-2 text-right font-bold">Achieved</th>
                            <th className="px-4 py-2 text-right font-bold">Rejected</th>
                            <th className="px-4 py-2 font-bold">Warehouse</th>
                            <th className="px-4 py-2 font-bold">By</th>
                          </tr>
                        </thead>
                        <tbody>
                          {day.records.map((record) => (
                            <tr key={record.id} className="border-b border-line/60 last:border-0">
                              <td className="px-4 py-2 text-[10px] text-ink-muted">
                                {new Date(record.recordedAt).toLocaleTimeString()}
                              </td>
                              <td className="px-4 py-2 tabular-nums text-[10px] text-ink-muted">
                                {record.planNumber ?? '—'}
                                {record.batchNumber && (
                                  <span className="ml-1.5 text-ink-faint">#{record.batchNumber}</span>
                                )}
                              </td>
                              <td className="px-4 py-2 text-[11px] font-semibold text-ink-2">{record.product}</td>
                              <td className="px-4 py-2 text-right text-[11px] text-ink-muted">
                                {record.receivedQuantity === null
                                  ? '—'
                                  : formatQty(record.receivedQuantity, record.unit)}
                              </td>
                              <td className="px-4 py-2 text-right text-[11px] font-bold text-ink-2">
                                {formatQty(record.achievedQuantity, record.unit)}
                              </td>
                              <td className="px-4 py-2 text-right text-[11px] text-ink-muted">
                                {Number(record.rejectedQuantity) > 0
                                  ? formatQty(record.rejectedQuantity, record.unit)
                                  : '—'}
                              </td>
                              <td className="px-4 py-2 text-[10px] text-ink-muted">
                                {record.warehouseName ?? '—'}
                              </td>
                              <td className="px-4 py-2 text-[10px] text-ink-muted">
                                {record.recordedByName ?? '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Record finished output — one batch per modal */}
      {recordTarget &&
        (() => {
          const { plan, item } = recordTarget;
          const form = forms[item.id];
          if (!form) return null;
          return (
            <FormModal
              title="Record finished output"
              subtitle={
                <span>
                  <span className="tabular-nums">{plan.planNumber}</span> ·{' '}
                  {item.bom?.finishedSku?.name ?? item.bom?.productName}
                </span>
              }
              onClose={() => setRecordTarget(null)}
              onSubmit={(e) => {
                e.preventDefault();
                void submit(plan, item);
              }}
              submitLabel="Record output"
              isSubmitting={busyItem === item.id}
              error={error || null}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-slate-600 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                  Required {formatQty(item.expectedOutput ?? item.targetQuantity, item.bom?.yieldUnit)}
                </span>
                <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                  Ground {formatNumber(item.groundQuantity)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                    Received {item.bom?.yieldUnit || 'from grinding'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.receivedQuantity}
                    onChange={(e) => {
                      const receivedValue = e.target.value;
                      // Achieved can never sit above what was received, so pulling
                      // received down pulls the achieved default down with it.
                      const next: Partial<FormState> = { receivedQuantity: receivedValue };
                      if (Number(form.achievedQuantity || 0) > Number(receivedValue || 0)) {
                        next.achievedQuantity = receivedValue;
                      }
                      update(item.id, next);
                    }}
                    className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
                  />
                  <p className="text-[9px] text-ink-faint">Handed over by the grinding station.</p>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                    Achieved {item.bom?.yieldUnit || 'output'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={form.receivedQuantity || undefined}
                    step="any"
                    value={form.achievedQuantity}
                    onChange={(e) => update(item.id, { achievedQuantity: e.target.value })}
                    className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                    Rejected / lost
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.rejectedQuantity}
                    onChange={(e) => {
                      // Rejects come straight out of the achieved quantity as they
                      // are typed, so the number recorded is what actually exists.
                      const nextRejected = Number(e.target.value || 0);
                      const previousRejected = Number(form.rejectedQuantity || 0);
                      const nextAchieved = Math.max(
                        0,
                        Number(form.achievedQuantity || 0) - (nextRejected - previousRejected)
                      );
                      update(item.id, {
                        rejectedQuantity: e.target.value,
                        achievedQuantity: String(nextAchieved),
                      });
                    }}
                    placeholder="0"
                    className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
                  />
                  <p className="text-[9px] text-ink-faint">Deducted from the achieved output.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                    Receive into warehouse
                  </label>
                  <select
                    value={form.warehouseId}
                    onChange={(e) => update(item.id, { warehouseId: e.target.value })}
                    className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs focus:outline-none focus:border-[#EA4335]"
                  >
                    <option value="">Select warehouse…</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                    Production date
                  </label>
                  <input
                    type="date"
                    value={form.productionDate}
                    onChange={(e) => update(item.id, { productionDate: e.target.value })}
                    className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                    Remarks
                  </label>
                  <input
                    value={form.remarks}
                    onChange={(e) => update(item.id, { remarks: e.target.value })}
                    placeholder="Optional"
                    className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
                  />
                </div>
              </div>
            </FormModal>
          );
        })()}

      {closeTarget && (
        <Modal onClose={() => setCloseTarget(null)}>
          <div className="w-full max-w-md rounded-xl border border-line bg-surface p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-ink">Close outstanding production</h3>
                <p className="mt-1 text-[11px] text-ink-muted">
                  {closeTarget.planNumber} will be completed with its remaining quantities explicitly
                  reconciled. This is recorded in the audit trail.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCloseTarget(null)}
                className="text-ink-faint hover:text-ink-muted"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                Reason for closing outstanding quantity
              </label>
              <textarea
                value={closeReason}
                onChange={(e) => setCloseReason(e.target.value)}
                rows={3}
                placeholder="e.g. Balance reconciled at shift close, spills/rejects written off"
                className="w-full rounded-lg border border-line px-3 py-2 text-xs focus:outline-none focus:border-[#EA4335]"
              />
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg bg-rose-600 px-3 py-2 text-[11px] font-semibold text-white"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCloseTarget(null)}
                className="h-9 rounded-lg border border-line px-4 text-xs font-semibold text-ink-muted hover:bg-surface-2"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={closeOutstanding}
                disabled={closing}
                className="flex h-9 items-center gap-2 rounded-lg bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {closing ? <Loader className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                Close outstanding
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
