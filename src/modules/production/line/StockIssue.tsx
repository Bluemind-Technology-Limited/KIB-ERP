import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { axiosClient } from '../../../lib/axiosClient';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { PageDescription } from '../../../components/ui/PageDescription';
import { Modal } from '../../../components/ui/Modal';
import { formatNumber, formatQty } from '../../../lib/format';
import { Button } from '../../../components/ui/Button';
import { Pagination } from '../../../components/ui/Pagination';
import { usePagination } from '../../../hooks/usePagination';

interface AggregatedIngredient {
  id: string;
  materialId: string;
  totalQuantity: string | number;
  unitOfMeasure: string;
  status: string;
  issuedQuantity?: string | number | null;
  returnedQuantity?: string | number | null;
  material: { id: string; name: string; sku: string; unitOfMeasure: string };
}

interface PlanItem {
  id: string;
  sequence: number;
  targetQuantity: string | number;
  bom: { productName: string; finishedSku?: { name: string; sku: string } | null };
}

interface Plan {
  id: string;
  planNumber: string;
  description?: string | null;
  status: string;
  scheduledFor?: string | null;
  createdBy?: { fullName: string } | null;
  items: PlanItem[];
  aggregatedIngredients: AggregatedIngredient[];
  releasedAt?: string | null;
  outstandingClosedAt?: string | null;
  outstandingCloseReason?: string | null;
  ingredientIssues?: Array<{
    id: string;
    materialId: string;
    quantity: string | number;
    unitOfMeasure: string;
    issuedAt: string;
    material?: { name: string; sku: string } | null;
  }>;
  progress: {
    issue: { totalIngredients: number; issuedIngredients: number; complete: boolean };
    grinding: { totalItems: number; done: number; complete: boolean };
    finishing: { totalItems: number; done: number; complete: boolean };
  };
}

interface ReleaseRecord {
  id: string;
  planNumber: string | null;
  materialName: string;
  unitOfMeasure: string;
  quantity: number;
  warehouseName: string | null;
  issuedByName: string | null;
  issuedAt: string;
}

const statusBadge: Record<string, string> = {
  SCHEDULED: 'bg-blue-600 text-white',
  IN_PROGRESS: 'bg-amber-600 text-white',
  COMPLETED: 'bg-emerald-600 text-white',
};

function apiError(err: any, fallback: string) {
  return err?.response?.data?.error || err?.message || fallback;
}

/** The finished products an order produces — the key orders are merged on. */
function planProducts(plan: Plan): string[] {
  return plan.items.map((item) => item.bom?.finishedSku?.name ?? item.bom?.productName ?? 'Product');
}

/**
 * Hover details for a merged row.
 *
 * The row shows one line ("PRD-387391680 +1"); this reveals the entries that
 * were folded into it. Rendered through a portal because the tables sit inside
 * `overflow-hidden` cards that would clip an absolutely positioned popover.
 */
function HoverTip({
  title,
  rows,
  children,
}: {
  title: string;
  rows: Array<{ id: string; left: string; value?: string }>;
  children: ReactNode;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number; above: boolean } | null>(null);

  const show = () => {
    const rect = anchor.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 260;
    setPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
      top: rect.bottom + 6,
      above: rect.bottom + 180 > window.innerHeight,
    });
  };

  const hide = useCallback(() => setPosition(null), []);

  // A page scroll would leave the portal behind the pointer.
  useEffect(() => {
    if (!position) return;
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [position, hide]);

  return (
    <span
      ref={anchor}
      className="inline-flex shrink-0"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      tabIndex={0}
    >
      {children}
      {position &&
        createPortal(
          <div
            role="tooltip"
            style={{
              left: position.left,
              top: position.above ? position.top - 12 : position.top,
              transform: position.above ? 'translateY(-100%)' : undefined,
            }}
            className="pointer-events-none fixed z-9999 w-max min-w-[190px] max-w-[260px] rounded-lg bg-slate-900 px-2.5 py-2 text-left shadow-xl shadow-black/40"
          >
            <p className="pb-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">{title}</p>
            {rows.map((row) => (
              <div key={row.id} className="flex items-baseline justify-between gap-4 py-0.5">
                <span className="tabular-nums text-[10px] font-semibold text-white">{row.left}</span>
                {row.value && <span className="shrink-0 text-[10px] text-slate-300">{row.value}</span>}
              </div>
            ))}
          </div>,
          document.body
        )}
    </span>
  );
}

/** Neutral "+N more" chip used by every merged row. */
function MergedChip({ count }: { count: number }) {
  return (
    <span className="cursor-help rounded-full bg-slate-600 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
      +{count}
    </span>
  );
}

export default function StockIssue() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  /** Scroll container of the release modal, so a failed release can be seen. */
  const releaseScrollRef = useRef<HTMLDivElement>(null);
  /** Drill-down day kept in the URL so the header Back/Forward controls work. */
  const [searchParams, setSearchParams] = useSearchParams();
  const openDayKey = searchParams.get('day');
  const setOpenDayKey = useCallback(
    (key: string | null) => {
      const next = new URLSearchParams(searchParams);
      if (key) next.set('day', key);
      else next.delete('day');
      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );
  /** The plan currently being released in the modal. */
  const [releasePlan, setReleasePlan] = useState<Plan | null>(null);
  const [warehouses, setWarehouses] = useState<{ id: string; name: string }[]>([]);
  const [warehouseId, setWarehouseId] = useState('');
  const [lines, setLines] = useState<Record<string, string>>({});
  const [releases, setReleases] = useState<ReleaseRecord[]>([]);
  const [releasesLoading, setReleasesLoading] = useState(true);
  const [releaseHistoryGroup, setReleaseHistoryGroup] = useState<{
    materialName: string;
    orderCount: number;
    releases: ReleaseRecord[];
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** Which history day is expanded (one at a time). */
  const [openHistoryDay, setOpenHistoryDay] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setReleasesLoading(true);
    try {
      const [queueRes, releaseRes, warehouseRes] = await Promise.all([
        axiosClient.get('/production-line/queue', { params: { station: 'ISSUE' } }),
        axiosClient.get('/production-line/releases', { params: { limit: 100 } }),
        axiosClient.get('/master-data/warehouses'),
      ]);
      setPlans(queueRes.data.plans || []);
      setReleases(releaseRes.data.releases || []);
      setWarehouses(warehouseRes.data.warehouses || []);
      setError('');
    } catch (err: any) {
      setError(apiError(err, 'Failed to load plans awaiting release'));
    } finally {
      setLoading(false);
      setReleasesLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);


  const openPlan = (plan: Plan) => {
    // Default each line to what is still outstanding, so a full release is one
    // click and a partial release is just editing the number.
    const next: Record<string, string> = {};
    for (const agg of plan.aggregatedIngredients) {
      const outstanding = Number(agg.totalQuantity) - Number(agg.issuedQuantity ?? 0);
      next[agg.id] = outstanding > 0.0001 ? String(outstanding) : '';
    }
    setLines(next);
    setReleasePlan(plan);
    setError('');
  };

  const closeRelease = () => {
    setReleasePlan(null);
    setLines({});
    setWarehouseId('');
  };

  /** Issue work grouped by production day — the same shape as the Grinding Station. */
  const issueDays = useMemo(() => {
    const byDate = new Map<
      string,
      {
        key: string;
        label: string;
        orders: number;
        issued: number;
        required: number;
        plans: Plan[];
        complete: boolean;
        started: boolean;
      }
    >();

    for (const plan of plans) {
      const raw = plan.scheduledFor ? new Date(plan.scheduledFor) : new Date();
      const key = `${raw.getFullYear()}-${String(raw.getMonth() + 1).padStart(2, '0')}-${String(
        raw.getDate()
      ).padStart(2, '0')}`;

      let day = byDate.get(key);
      if (!day) {
        day = {
          key,
          label: raw.toLocaleDateString(),
          orders: 0,
          issued: 0,
          required: 0,
          plans: [],
          complete: true,
          started: false,
        };
        byDate.set(key, day);
      }

      day.orders += 1;
      day.plans.push(plan);
      day.issued += Number(plan.progress.issue.issuedIngredients ?? 0);
      day.required += Number(plan.progress.issue.totalIngredients ?? 0);
      if (Number(plan.progress.issue.issuedIngredients ?? 0) > 0) day.started = true;
      if (!plan.progress.issue.complete) day.complete = false;
    }

    return [...byDate.values()].sort((a, b) => a.key.localeCompare(b.key));
  }, [plans]);

  const { page, totalPages, total, pageItems, setPage } = usePagination(issueDays);

  /** Release history grouped by day, then merged by ingredient + warehouse + user. */
  const historyDays = useMemo(() => {
    type Group = {
      key: string;
      materialName: string;
      unitOfMeasure: string;
      warehouseName: string | null;
      issuedByName: string | null;
      quantity: number;
      lastAt: string;
      releases: ReleaseRecord[];
    };
    type Day = {
      key: string;
      label: string;
      groups: Group[];
      quantity: number;
      orders: Set<string>;
    };

    const byDate = new Map<string, Day & { groupIndex: Map<string, Group> }>();

    for (const release of releases) {
      const raw = new Date(release.issuedAt);
      const key = `${raw.getFullYear()}-${String(raw.getMonth() + 1).padStart(2, '0')}-${String(
        raw.getDate()
      ).padStart(2, '0')}`;

      let day = byDate.get(key);
      if (!day) {
        day = {
          key,
          label: raw.toLocaleDateString(),
          groups: [],
          groupIndex: new Map(),
          quantity: 0,
          orders: new Set(),
        };
        byDate.set(key, day);
      }

      // Same ingredient, warehouse and user on the same day is one physical
      // hand-over — the orders behind it are folded into a "+N" chip.
      const groupKey = [
        release.materialName,
        release.unitOfMeasure,
        release.warehouseName ?? '',
        release.issuedByName ?? '',
      ].join('|');

      let group = day.groupIndex.get(groupKey);
      if (!group) {
        group = {
          key: groupKey,
          materialName: release.materialName,
          unitOfMeasure: release.unitOfMeasure,
          warehouseName: release.warehouseName,
          issuedByName: release.issuedByName,
          quantity: 0,
          lastAt: release.issuedAt,
          releases: [],
        };
        day.groupIndex.set(groupKey, group);
        day.groups.push(group);
      }

      group.quantity += Number(release.quantity ?? 0);
      group.releases.push(release);
      if (new Date(release.issuedAt).getTime() > new Date(group.lastAt).getTime()) {
        group.lastAt = release.issuedAt;
      }

      day.quantity += Number(release.quantity ?? 0);
      if (release.planNumber) day.orders.add(release.planNumber);
    }

    return [...byDate.values()]
      .map(({ groupIndex: _groupIndex, ...day }) => ({
        ...day,
        groups: [...day.groups].sort(
          (a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime()
        ),
      }))
      .sort((a, b) => b.key.localeCompare(a.key));
  }, [releases]);

  /**
   * `Not enough stock to release: A: needs …; B: needs …` becomes a list so the
   * per-material shortages are readable instead of one long sentence.
   */
  const shortageLines = useMemo(() => {
    const prefix = 'Not enough stock to release:';
    if (!error.startsWith(prefix)) return null;
    return error
      .slice(prefix.length)
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean);
  }, [error]);

  const submit = async (plan: Plan) => {
    const payloadLines = Object.entries(lines)
      .map(([aggregatedIngredientId, value]) => ({
        aggregatedIngredientId,
        quantity: Number(value),
      }))
      .filter((line) => Number(line.quantity) > 0);

    if (payloadLines.length === 0) {
      setError('Enter a quantity to release for at least one ingredient.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      // Deducts what was entered (earliest-expiry lots first, across warehouses)
      // and hands the released quantity to the Grinding Station.
      const res = await axiosClient.post(`/production-line/plans/${plan.id}/issue`, {
        lines: payloadLines,
        warehouseId: warehouseId || null,
      });

      // Repopulate the inputs with whatever is still outstanding.
      const updated = res.data?.plan;
      if (updated?.aggregatedIngredients) {
        const next: Record<string, string> = {};
        for (const agg of updated.aggregatedIngredients as Array<{
          id: string;
          totalQuantity: string | number;
          issuedQuantity?: string | number | null;
        }>) {
          const outstanding = Number(agg.totalQuantity) - Number(agg.issuedQuantity ?? 0);
          next[agg.id] = outstanding > 0.0001 ? String(outstanding) : '';
        }
        setLines(next);
        setReleasePlan(updated);
      }

      await load();
    } catch (err: any) {
      setError(apiError(err, 'Failed to release the ingredients'));
      // The modal is its own scroll container — bring the alert into view.
      requestAnimationFrame(() =>
        releaseScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full space-y-6">
      {/* Header — actions grouped together */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink">Ingredients Station</h2>
          <PageDescription>Orders released by production. Release the ingredients to grinding — that is when stock is deducted.</PageDescription>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex h-9 items-center justify-center rounded-md border border-line bg-surface px-3 text-xs font-semibold text-ink-3 transition-colors hover:bg-surface-3 disabled:opacity-50"
          >
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg bg-blue-600 px-4 py-3 text-xs font-semibold leading-relaxed text-white"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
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
            title="No plans awaiting ingredients"
            hint="Scheduled plans with unissued ingredients appear here."
          />
        </div>
      ) : openDayKey && issueDays.some((d) => d.key === openDayKey) ? (
        <div className="space-y-3">
          {(() => {
            const day = issueDays.find((d) => d.key === openDayKey);
            if (!day) return null;
            return (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-ink">{day.label}</h3>
                    <p className="text-[10px] text-ink-faint">
                      {formatNumber(day.orders)} order(s) · {formatNumber(day.issued)} of{' '}
                      {formatNumber(day.required)} ingredients released
                    </p>
                  </div>
                  <span
                    className={`rounded-full inline-block text-center whitespace-nowrap min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${day.complete
                      ? 'bg-emerald-600 text-white'
                      : day.started
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-600 text-white'
                      }`}
                  >
                    {day.complete ? 'Completed' : day.started ? 'Started' : 'Pending'}
                  </span>
                </div>

                <div className="overflow-hidden rounded-xl border border-line bg-surface">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-line text-[9px] uppercase tracking-wider text-ink-faint">
                        <th className="w-full px-4 py-2 font-semibold">Order</th>
                        <th className="px-4 py-2 text-right font-semibold">Products</th>
                        <th className="px-4 py-2 text-right font-semibold">Released</th>
                        <th className="px-4 py-2 text-right font-semibold">Action</th>
                        <th className="px-4 py-2 text-right font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        // Orders that produce the same products are one line —
                        // the station hands out the same ingredients for both.
                        const groups: Plan[][] = [];
                        const byProducts = new Map<string, Plan[]>();
                        for (const plan of day.plans) {
                          const key = planProducts(plan).sort().join('|');
                          const existing = byProducts.get(key);
                          if (existing) existing.push(plan);
                          else {
                            const list = [plan];
                            byProducts.set(key, list);
                            groups.push(list);
                          }
                        }

                        return groups.map((group) => {
                          const lead = group[0];
                          const issued = group.reduce(
                            (sum, plan) => sum + Number(plan.progress.issue.issuedIngredients ?? 0),
                            0
                          );
                          const required = group.reduce(
                            (sum, plan) => sum + Number(plan.progress.issue.totalIngredients ?? 0),
                            0
                          );
                          const complete = group.every((plan) => plan.progress.issue.complete);
                          const started = group.some(
                            (plan) => Number(plan.progress.issue.issuedIngredients ?? 0) > 0
                          );
                          const sameStatus = group.every((plan) => plan.status === lead.status);
                          const status = sameStatus
                            ? lead.status
                            : complete
                              ? 'COMPLETED'
                              : started
                                ? 'IN_PROGRESS'
                                : 'SCHEDULED';
                          const creators = [
                            ...new Set(group.map((plan) => plan.createdBy?.fullName).filter(Boolean) as string[]),
                          ];

                          return (
                            <tr key={lead.id} className="border-b border-line/60 last:border-0">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1.5">
                                  <p className="tabular-nums text-[11px] font-bold text-ink">{lead.planNumber}</p>
                                  {group.length > 1 && (
                                    <HoverTip
                                      title={`${formatNumber(group.length)} orders · same products`}
                                      rows={group.map((plan) => ({
                                        id: plan.id,
                                        left: plan.planNumber,
                                        value: `${formatNumber(
                                          plan.progress.issue.issuedIngredients ?? 0
                                        )} / ${formatNumber(plan.progress.issue.totalIngredients ?? 0)}`,
                                      }))}
                                    >
                                      <MergedChip count={group.length - 1} />
                                    </HoverTip>
                                  )}
                                </div>
                                <p className="text-[9px] text-ink-faint">
                                  {creators.length ? creators.join(', ') : '—'}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-right text-[11px] text-ink-muted">
                                {planProducts(lead).join(', ')}
                              </td>
                              <td className="px-4 py-3 text-right text-[11px] font-semibold text-ink-2">
                                {formatNumber(issued)} / {formatNumber(required)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <Button
                                  type="button"
                                  onClick={() => openPlan(lead)}
                                  className="ml-auto flex h-7 items-center gap-1 px-2.5 text-[10px]"
                                >
                                  Release
                                </Button>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <span
                                  className={`rounded-full inline-block text-center whitespace-nowrap min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${statusBadge[status] ?? 'bg-slate-600 text-white'
                                    }`}
                                >
                                  {status.replace('_', ' ')}
                                </span>
                              </td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-[9px] uppercase tracking-wider text-ink-faint">
                <th className="w-full px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 text-right font-semibold">Orders</th>
                <th className="px-4 py-3 text-right font-semibold">Released</th>
                <th className="px-4 py-3 text-right font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((day) => (
                <tr
                  key={day.key}
                  onClick={() => setOpenDayKey(day.key)}
                  className="cursor-pointer border-b border-line/60 last:border-0 hover:bg-surface-2"
                >
                  <td className="px-4 py-3 text-[11px] font-semibold text-ink">{day.label}</td>
                  <td className="px-4 py-3 text-right text-[11px] font-bold text-ink">
                    {formatNumber(day.orders)}
                  </td>
                  <td className="px-4 py-3 text-right text-[11px] text-ink-muted">
                    {formatNumber(day.issued)} / {formatNumber(day.required)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span
                      className={`rounded-full inline-block text-center whitespace-nowrap min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${day.complete
                        ? 'bg-emerald-600 text-white'
                        : day.started
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-600 text-white'
                        }`}
                    >
                      {day.complete ? 'Completed' : day.started ? 'Started' : 'Pending'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
        </div>
      )}

      {/* Release history — always below the queue, grouped by day */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <p className="text-[11px] font-bold text-ink">Release history</p>
            <p className="text-[10px] text-ink-faint">
              Every ingredient handed to grinding, grouped by day.
            </p>
          </div>
          <span className="text-[9px] font-semibold text-ink-faint">
            {formatNumber(historyDays.reduce((sum, day) => sum + day.groups.length, 0))} line(s)
          </span>
        </div>

        {releasesLoading ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ) : historyDays.length === 0 ? (
          <EmptyState
            title="No releases yet"
            hint="Released ingredients appear here with the order, quantity and user."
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
                        {formatNumber(day.groups.length)} line(s) · {formatNumber(day.orders.size)} order(s)
                      </p>
                    </div>
                    <span className="rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider shrink-0 bg-slate-600 text-white">
                      {isOpen ? 'Hide' : 'View'}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="overflow-x-auto border-t border-line">
                      <table className="w-full min-w-[720px] text-left">
                        <thead>
                          <tr className="border-b border-line text-[9px] uppercase tracking-wider text-ink-faint">
                            <th className="px-4 py-2 font-semibold">Released at</th>
                            <th className="px-4 py-2 font-semibold">Order</th>
                            <th className="px-4 py-2 font-semibold">Ingredient</th>
                            <th className="px-4 py-2 text-right font-semibold">Quantity</th>
                            <th className="px-4 py-2 font-semibold">Warehouse</th>
                            <th className="px-4 py-2 font-semibold">By</th>
                          </tr>
                        </thead>
                        <tbody>
                          {day.groups.map((group) => {
                            const orderNumbers = [
                              ...new Set(group.releases.map((r) => r.planNumber).filter(Boolean) as string[]),
                            ];
                            const extraOrders = Math.max(0, orderNumbers.length - 1);
                            return (
                              <tr key={group.key} className="border-b border-line/60 last:border-0">
                                <td className="px-4 py-2 text-[10px] text-ink-muted">
                                  {new Date(group.lastAt).toLocaleTimeString()}
                                  {group.releases.length > 1 && (
                                    <span className="ml-1.5 text-[9px] font-semibold text-ink-faint">
                                      {formatNumber(group.releases.length)} entries
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-2 tabular-nums text-[10px] text-ink-muted">
                                  <span className="inline-flex items-center gap-1.5">
                                    {orderNumbers[0] ?? '—'}
                                    {extraOrders > 0 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setReleaseHistoryGroup({
                                            materialName: group.materialName,
                                            orderCount: orderNumbers.length,
                                            releases: group.releases,
                                          })
                                        }
                                        className="cursor-pointer"
                                        title="View release history"
                                      >
                                        <MergedChip count={extraOrders} />
                                      </button>
                                    )}
                                  </span>
                                </td>
                                <td className="px-4 py-2 text-[10px] font-medium text-ink-2">
                                  {group.materialName}
                                </td>
                                <td className="px-4 py-2 text-right text-[10px] font-semibold text-ink-2">
                                  {formatQty(group.quantity, group.unitOfMeasure)}
                                </td>
                                <td className="px-4 py-2 text-[10px] text-ink-muted">
                                  {group.warehouseName ?? '—'}
                                </td>
                                <td className="px-4 py-2 text-[10px] text-ink-muted">
                                  {group.issuedByName ?? '—'}
                                </td>
                              </tr>
                            );
                          })}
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

      {/* Release form for one order */}
      {releasePlan && (
        <Modal onClose={closeRelease}>
          <div ref={releaseScrollRef} className="max-h-[88vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-xl bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">
                  Release ingredients
                </p>
                <h3 className="text-sm font-bold text-ink">{releasePlan.planNumber}</h3>
                <p className="text-[10px] text-ink-faint">
                  {releasePlan.items
                    .map((item) => item.bom?.finishedSku?.name ?? item.bom?.productName ?? 'Product')
                    .join(', ')}
                </p>
              </div>
              <button
                type="button"
                onClick={closeRelease}
                className="text-ink-faint hover:text-ink-muted"
              >
                ✕
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg bg-blue-600 px-3.5 py-2.5 text-[11px] font-semibold leading-relaxed text-white"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {shortageLines ? (
                  <div className="min-w-0">
                    <p>Not enough stock to release</p>
                    <ul className="mt-1 space-y-0.5 font-medium text-blue-100">
                      {shortageLines.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <span>{error}</span>
                )}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                Release from warehouse
              </label>
              <select
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                className="h-9 w-full max-w-sm rounded-lg border border-line bg-surface px-2 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
              >
                <option value="">Any warehouse — earliest expiry first</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-faint">
                    <th className="px-3 py-2 font-semibold">Ingredient</th>
                    <th className="px-3 py-2 font-semibold">Required</th>
                    <th className="px-3 py-2 font-semibold">Released</th>
                    <th className="px-3 py-2 font-semibold">Outstanding</th>
                    <th className="px-3 py-2 font-semibold">Release now</th>
                  </tr>
                </thead>
                <tbody>
                  {releasePlan.aggregatedIngredients.map((agg) => {
                    const issued = Number(agg.issuedQuantity ?? 0);
                    const required = Number(agg.totalQuantity);
                    const outstanding = Math.max(0, required - issued);
                    // The material's pack label is the unit — the row always
                    // reads as a count of those packs (50 × 25 KG).
                    const uom = agg.material.unitOfMeasure ?? agg.unitOfMeasure;
                    return (
                      <tr key={agg.id} className="border-b border-line last:border-0">
                        <td className="px-3 py-2">
                          <p className="text-[11px] font-bold text-ink-2">{agg.material.name}</p>
                          <p className="text-[9px] tabular-nums text-ink-faint">{agg.material.sku}</p>
                        </td>
                        <td className="px-3 py-2 text-[11px] text-ink-muted">
                          {formatQty(required, uom)}
                        </td>
                        <td className="px-3 py-2 text-[11px]">
                          <span
                            className={
                              outstanding > 0.0001
                                ? 'font-semibold text-amber-600 dark:text-amber-300'
                                : 'font-semibold text-emerald-600 dark:text-emerald-300'
                            }
                          >
                            {formatNumber(issued)} / {formatNumber(required)}
                          </span>
                          <p className="text-[9px] text-ink-faint">{uom}</p>
                        </td>
                        <td
                          className={`px-3 py-2 text-[11px] font-bold ${outstanding > 0.0001
                            ? 'text-amber-600 dark:text-amber-300'
                            : 'text-emerald-600 dark:text-emerald-300'
                            }`}
                        >
                          {formatNumber(outstanding)}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={lines[agg.id] ?? ''}
                            onChange={(e) =>
                              setLines((prev) => ({ ...prev, [agg.id]: e.target.value }))
                            }
                            disabled={outstanding <= 0.0001}
                            placeholder={outstanding > 0.0001 ? String(outstanding) : '0'}
                            className="h-8 w-24 rounded-lg border border-line bg-surface px-2 text-xs text-ink focus:outline-none focus:border-[#EA4335] disabled:bg-surface-3 disabled:text-ink-faint"
                          />
                          <p className="text-[9px] text-ink-faint">{uom}</p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="text-[10px] text-ink-faint">
              Enter what you are handing over. Stock is deducted from the selected warehouse (or the
              earliest-expiry lots across all of them) and released to the Grinding Station.
            </p>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeRelease}
                className="inline-flex h-9 items-center justify-center rounded-md border border-line bg-surface px-4 text-xs font-semibold text-ink-3 transition-colors hover:bg-surface-3"
              >
                Close
              </button>
              <Button
                onClick={() => submit(releasePlan)}
                disabled={submitting}
                className="flex items-center gap-2 px-4 h-9 text-xs disabled:opacity-50"
              >
                {submitting ? 'Releasing…' : 'Release to grinding'}
              </Button>
            </div>

            {/* Release record for this order */}
            {releasePlan.ingredientIssues && releasePlan.ingredientIssues.length > 0 && (
              <div className="overflow-hidden rounded-lg border border-line">
                <div className="border-b border-line bg-surface-2 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                  Release record
                </div>
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-line text-[9px] uppercase tracking-wider text-ink-faint">
                      <th className="px-3 py-1.5 font-semibold">Released at</th>
                      <th className="px-3 py-1.5 font-semibold">Ingredient</th>
                      <th className="px-3 py-1.5 text-right font-semibold">Quantity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {releasePlan.ingredientIssues.map((issue) => (
                      <tr key={issue.id} className="border-b border-line last:border-0">
                        <td className="px-3 py-1.5 text-[10px] text-ink-muted">
                          {new Date(issue.issuedAt).toLocaleString()}
                        </td>
                        <td className="px-3 py-1.5 text-[10px] text-ink-muted">
                          {issue.material?.name ?? issue.materialId}
                        </td>
                        <td className="px-3 py-1.5 text-right text-[10px] font-semibold text-ink-2">
                          {formatQty(issue.quantity, issue.unitOfMeasure)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Modal>
      )}
      {releaseHistoryGroup && (
        <Modal onClose={() => setReleaseHistoryGroup(null)}>
          <div className="bg-surface rounded-xl w-full max-w-lg p-5 space-y-4 max-h-[85vh] overflow-y-auto overscroll-contain">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-ink">{releaseHistoryGroup.materialName}</h3>
                <p className="text-[10px] text-ink-faint mt-0.5">
                  {formatNumber(releaseHistoryGroup.releases.length)} releases · {formatNumber(releaseHistoryGroup.orderCount)} orders
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReleaseHistoryGroup(null)}
                className="text-ink-faint hover:text-ink-muted"
              >
                ✕
              </button>
            </div>

            <div className="overflow-hidden rounded-lg border border-line">
              <table className="w-full text-left">
                <thead className="bg-surface-2">
                  <tr className="border-b border-line text-[9px] uppercase tracking-wider text-ink-faint">
                    <th className="px-3 py-2 font-semibold">Order</th>
                    <th className="px-3 py-2 font-semibold">Time</th>
                    <th className="px-3 py-2 text-right font-semibold">Quantity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {releaseHistoryGroup.releases.map((r) => (
                    <tr key={r.id} className="hover:bg-surface-2/50">
                      <td className="px-3 py-2 tabular-nums text-[11px] font-semibold text-ink whitespace-nowrap">
                        {r.planNumber ?? '—'}
                      </td>
                      <td className="px-3 py-2 text-[11px] text-ink-muted whitespace-nowrap">
                        {new Date(r.issuedAt).toLocaleTimeString()}
                      </td>
                      <td className="px-3 py-2 text-right text-[11px] font-semibold text-ink whitespace-nowrap">
                        {formatQty(r.quantity, r.unitOfMeasure)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
