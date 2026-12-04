import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { axiosClient } from '../../../lib/axiosClient';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { DetailsModal } from '../../../components/ui/DetailsModal';
import { PageDescription } from '../../../components/ui/PageDescription';
import { formatNumber } from '../../../lib/format';
import { Pagination } from '../../../components/ui/Pagination';
import { usePagination } from '../../../hooks/usePagination';

interface LotLine {
  batchNumber: string;
  quantity: number;
}

interface MaterialLine {
  materialId: string;
  name: string;
  sku?: string;
  unit: string;
  quantity: number;
  value?: number;
  lots: LotLine[];
}

interface StageLine {
  id: string;
  stage: 'GRINDING' | 'FINISHING';
  planNumber: string;
  product: string;
  expected: number;
  achieved: number;
  unit: string;
  value: number;
  machine?: string | null;
}

interface DailyDay {
  date: string;
  complete: boolean;
  achieved: {
    outputQty: number;
    outputValue: number;
    grindingQty: number;
    lines: StageLine[];
    materials: MaterialLine[];
    ingredients: MaterialLine[];
  };
  wip: {
    quantity: number;
    value: number;
    lines: Array<MaterialLine & { arm: 'INGREDIENTS' | 'GRINDING' | 'PRODUCTION'; materialId: string | null }>;
  };
}

const qty = (value: number) => formatNumber(value);

const dayLabel = (key: string) =>
  new Date(`${key}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

/**
 * "Turmeric 200 kg (20 kg × 10 receipts)" — breaks a total back into the
 * receipts/lots it came from.
 */
const breakdown = (lots: LotLine[], unit: string) => {
  if (!lots || lots.length === 0) return '';
  const quantities = lots.map((l) => Number(l.quantity));
  const allSame = quantities.every((q) => Math.abs(q - quantities[0]) < 1e-9);
  if (lots.length > 1 && allSame) return `${qty(quantities[0])} ${unit} × ${lots.length}`;
  return lots.map((l) => `${qty(l.quantity)} ${unit}`).join(' · ');
};

const breakdownLabel = (lots: LotLine[]) => {
  const numbers = lots.map((l) => l.batchNumber).filter((b) => b && b !== '—');
  return [...new Set(numbers)].join(' · ');
};

const ARM_LABEL: Record<string, string> = {
  INGREDIENTS: 'Ingredients',
  GRINDING: 'Grinding',
  PRODUCTION: 'Production',
};

const dayStatus = (day: DailyDay) =>
  day.complete
    ? { label: 'Complete', className: 'bg-emerald-600 text-white' }
    : day.wip.lines.length > 0
      ? { label: 'WIP open', className: 'bg-amber-600 text-white' }
      : { label: 'In progress', className: 'bg-sky-600 text-white' };

const achievedSummary = (day: DailyDay) =>
  `${qty(day.achieved.grindingQty)} ground · ${qty(day.achieved.outputQty)} finished`;

const wipSummary = (day: DailyDay) =>
  day.wip.lines.length > 0
    ? `${formatNumber(day.wip.lines.length)} line(s)`
    : day.complete
      ? 'None'
      : 'Finishing outstanding';

/** One product's day: how much it finished, how much it ground, and what rolled over. */
interface ProductSummary {
  key: string;
  product: string;
  unit: string;
  grindingExpected: number;
  grindingAchieved: number;
  finishingExpected: number;
  finishingAchieved: number;
  wipQuantity: number;
  stageLines: StageLine[];
  wipLines: Array<MaterialLine & { arm: 'INGREDIENTS' | 'GRINDING' | 'PRODUCTION'; materialId: string | null }>;
}

/** Group a day's stage records and production WIP by product. */
function productSummaries(day: DailyDay): ProductSummary[] {
  const byProduct = new Map<string, ProductSummary>();

  const ensure = (product: string, unit: string): ProductSummary => {
    const key = (product || 'Unknown').trim().toLowerCase();
    let row = byProduct.get(key);
    if (!row) {
      row = {
        key,
        product: product || 'Unknown',
        unit,
        grindingExpected: 0,
        grindingAchieved: 0,
        finishingExpected: 0,
        finishingAchieved: 0,
        wipQuantity: 0,
        stageLines: [],
        wipLines: [],
      };
      byProduct.set(key, row);
    }
    return row;
  };

  for (const line of day.achieved.lines) {
    const row = ensure(line.product, line.unit);
    row.stageLines.push(line);
    if (line.stage === 'GRINDING') {
      row.grindingExpected += Number(line.expected ?? 0);
      row.grindingAchieved += Number(line.achieved ?? 0);
    } else {
      row.finishingExpected += Number(line.expected ?? 0);
      row.finishingAchieved += Number(line.achieved ?? 0);
    }
  }

  // Only production WIP is product-bound; ingredient/grinding carryover is material.
  for (const line of day.wip.lines) {
    if (line.arm !== 'PRODUCTION') continue;
    const row = ensure(line.name, line.unit);
    row.wipQuantity += Number(line.quantity ?? 0);
    row.wipLines.push(line);
  }

  return [...byProduct.values()].sort((a, b) => a.product.localeCompare(b.product));
}

const productStatus = (row: ProductSummary) => {
  const unfinished = row.wipQuantity > 0.0001;
  const short = row.finishingExpected > 0 && row.finishingAchieved + 0.0001 < row.finishingExpected;
  if (!unfinished && !short) return { label: 'Finished', className: 'bg-emerald-600 text-white' };
  return { label: 'WIP open', className: 'bg-amber-600 text-white' };
};

export default function DailyRecords({ searchQuery = '' }: { searchQuery?: string }) {
  const [days, setDays] = useState<DailyDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // The open day lives in the URL (?day=YYYY-MM-DD) so the header history
  // controls return to the list instead of leaving the page.
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedDate = searchParams.get('day');
  const [viewing, setViewing] = useState<
    | { type: 'day'; arm: 'achieved' | 'wip' }
    | { type: 'product'; product: ProductSummary }
    | null
  >(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get<{ days: DailyDay[] }>('/production-line/daily-records');
      setDays(res.data.days ?? []);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load daily production records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const q = searchQuery.trim().toLowerCase();
  const filtered = !q
    ? days
    : days.filter(
        (day) =>
          dayLabel(day.date).toLowerCase().includes(q) ||
          day.date.includes(q) ||
          day.achieved.lines.some(
            (l) =>
              l.product.toLowerCase().includes(q) || l.planNumber.toLowerCase().includes(q)
          ) ||
          [...day.achieved.materials, ...day.achieved.ingredients, ...day.wip.lines].some((m) =>
            `${m.name} ${m.sku ?? ''}`.toLowerCase().includes(q)
          )
      );

  const { page, totalPages, total, pageItems, setPage } = usePagination(filtered);

  const selectedDay = selectedDate ? days.find((d) => d.date === selectedDate) ?? null : null;

  // ---------------------------------------------------------------------------
  // Day detail page
  // ---------------------------------------------------------------------------
  if (selectedDay) {
    const status = dayStatus(selectedDay);
    const products = productSummaries(selectedDay);
    const materialWip = selectedDay.wip.lines.filter((line) => line.arm !== 'PRODUCTION');

    return (
      <div className="w-full mx-auto space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-bold tracking-tight text-ink">{dayLabel(selectedDay.date)}</h2>
            <PageDescription>Production recorded for this day, and any remainder carried forward.</PageDescription>
          </div>
          <span
            className={`ml-auto rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${status.className}`}
          >
            {status.label}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface p-3">
            <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Ground quantity</p>
            <p className="text-lg font-bold text-ink">{qty(selectedDay.achieved.grindingQty)}</p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-3">
            <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Finished output</p>
            <p className="text-lg font-bold text-ink">{qty(selectedDay.achieved.outputQty)}</p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-3">
            <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Stage records</p>
            <p className="text-lg font-bold text-ink">{formatNumber(selectedDay.achieved.lines.length)}</p>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <p className="text-[11px] font-bold text-ink">By product</p>
              <p className="text-[10px] text-ink-faint">
                What each product finished today, and what carried over as WIP.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setViewing({ type: 'day', arm: 'achieved' })}
              className="rounded-md bg-slate-700 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-slate-800"
            >
              Day materials
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                  <th className="px-4 py-3 font-bold">Product</th>
                  <th className="px-4 py-3 text-right font-bold">Ground</th>
                  <th className="px-4 py-3 text-right font-bold">Finished</th>
                  <th className="px-4 py-3 text-right font-bold">WIP</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 text-right font-bold">Action</th>
                </tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-xs text-ink-faint">
                      No product records for this day.
                    </td>
                  </tr>
                ) : (
                  products.map((row) => {
                    const rowStatus = productStatus(row);
                    return (
                      <tr
                        key={row.key}
                        role="button"
                        tabIndex={0}
                        onClick={() => setViewing({ type: 'product', product: row })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setViewing({ type: 'product', product: row });
                          }
                        }}
                        className="cursor-pointer border-b border-line/60 outline-none last:border-0 hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#EA4335]/40"
                      >
                        <td className="px-4 py-3 text-[13px] font-bold text-ink">{row.product}</td>
                        <td className="px-4 py-3 text-right text-[11px] text-ink-muted">
                          {row.grindingExpected > 0 || row.grindingAchieved > 0
                            ? `${qty(row.grindingAchieved)} / ${qty(row.grindingExpected)} ${row.unit}`
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-right text-[11px] font-semibold text-ink-2">
                          {row.finishingExpected > 0 || row.finishingAchieved > 0
                            ? `${qty(row.finishingAchieved)} / ${qty(row.finishingExpected)} ${row.unit}`
                            : '—'}
                        </td>
                        <td
                          className={`px-4 py-3 text-right text-[11px] font-bold ${
                            row.wipQuantity > 0.0001
                              ? 'text-amber-600 dark:text-amber-300'
                              : 'text-ink-muted'
                          }`}
                        >
                          {row.wipQuantity > 0.0001 ? `${qty(row.wipQuantity)} ${row.unit}` : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${rowStatus.className}`}
                          >
                            {rowStatus.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setViewing({ type: 'product', product: row });
                            }}
                            className="rounded-md bg-slate-700 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-slate-800"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {materialWip.length > 0 && (
          <button
            type="button"
            onClick={() => setViewing({ type: 'day', arm: 'wip' })}
            className="flex w-full items-center justify-between gap-3 rounded-lg bg-amber-600 px-4 py-2.5 text-left transition-colors hover:bg-amber-700"
          >
            <span className="text-[11px] font-bold text-white">
              Material carryover: {formatNumber(materialWip.length)} line(s)
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-white">View</span>
          </button>
        )}

        {viewing?.type === 'product' && (
          <ProductDetails
            day={selectedDay}
            product={viewing.product}
            onClose={() => setViewing(null)}
          />
        )}
        {viewing?.type === 'day' && (
          <DayDetails day={selectedDay} arm={viewing.arm} onClose={() => setViewing(null)} />
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Date list page
  // ---------------------------------------------------------------------------
  return (
    <div className="w-full mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink">Daily Production Records</h2>
          <PageDescription>
            What each arm achieved per production day, and any remainder carried forward as WIP.
          </PageDescription>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-600 px-4 py-3 text-xs font-semibold text-white">{error}</div>
      )}

      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton cols={4} rows={6} hasAvatar={false} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No production recorded yet."
            hint="Days appear here once the grinding and production stations record output."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3 font-bold">Production Date</th>
                  <th className="px-4 py-3 font-bold">Ground / Finished</th>
                  <th className="px-4 py-3 font-bold">WIP / Carryover</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((day) => {
                  const status = dayStatus(day);
                  return (
                    <tr
                      key={day.date}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSearchParams({ day: day.date })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSearchParams({ day: day.date });
                        }
                      }}
                      className={`cursor-pointer border-b border-line outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#EA4335]/40 ${
                        day.complete
                          ? 'bg-emerald-50/60 hover:bg-emerald-100/60 dark:bg-emerald-500/[0.07] dark:hover:bg-emerald-500/15'
                          : 'hover:bg-surface-2/70'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <span className="text-[13px] font-bold text-ink">{dayLabel(day.date)}</span>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-ink-2">{achievedSummary(day)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider ${
                            day.wip.lines.length > 0 || !day.complete
                              ? 'text-amber-600 dark:text-amber-300'
                              : 'text-ink-muted'
                          }`}
                        >
                          {wipSummary(day)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${status.className}`}
                        >
                          {status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
          </div>
        )}
      </div>
    </div>
  );
}

function ProductDetails({
  day,
  product,
  onClose,
}: {
  day: DailyDay;
  product: ProductSummary;
  onClose: () => void;
}) {
  const status = productStatus(product);
  const hasGrinding = product.grindingExpected > 0 || product.grindingAchieved > 0;
  const hasFinishing = product.finishingExpected > 0 || product.finishingAchieved > 0;

  return (
    <DetailsModal
      title={product.product}
      subtitle={`${dayLabel(day.date)} · finished output and WIP`}
      status={status}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="h-8 px-4 rounded-lg bg-slate-700 text-[11px] font-bold text-white transition-colors hover:bg-slate-800"
        >
          Close
        </button>
      }
      sections={[
        {
          title: 'Output',
          fields: [
            {
              label: 'Ground',
              value: hasGrinding
                ? `${qty(product.grindingAchieved)} / ${qty(product.grindingExpected)} ${product.unit}`
                : '—',
            },
            {
              label: 'Finished',
              value: hasFinishing
                ? `${qty(product.finishingAchieved)} / ${qty(product.finishingExpected)} ${product.unit}`
                : '—',
            },
            {
              label: 'WIP',
              value:
                product.wipQuantity > 0.0001
                  ? `${qty(product.wipQuantity)} ${product.unit}`
                  : 'None',
            },
          ],
        },
        {
          title: 'What was done',
          fields: [
            {
              label: 'Stage records',
              wide: true,
              value:
                product.stageLines.length === 0 ? (
                  '—'
                ) : (
                  <div className="space-y-1">
                    {product.stageLines.map((line) => (
                      <div
                        key={line.id}
                        className="flex items-center justify-between gap-2 border-b border-line pb-1 last:border-0"
                      >
                        <span className="min-w-0 truncate">
                          <span className="text-[9px] font-bold uppercase text-ink-faint">
                            {line.stage}
                          </span>{' '}
                          <span className="tabular-nums">{line.planNumber}</span>
                          {line.machine && (
                            <span className="block text-[9px] font-medium text-ink-faint">
                              {line.machine}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 text-ink-muted">
                          {qty(line.achieved)} / {qty(line.expected)} {line.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                ),
            },
          ],
        },
        {
          title: 'WIP',
          fields: [
            {
              label: 'Carried forward',
              wide: true,
              value:
                product.wipLines.length === 0 ? (
                  <span className="text-emerald-600 dark:text-emerald-300">
                    Nothing outstanding — this product is finished.
                  </span>
                ) : (
                  <div className="space-y-1">
                    {product.wipLines.map((line, index) => (
                      <div
                        key={`${line.name}-${index}`}
                        className="border-b border-line pb-1 last:border-0"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className="min-w-0">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">
                              {ARM_LABEL[line.arm]}
                            </span>{' '}
                            <span className="font-semibold">{line.name}</span>{' '}
                            <span className="text-ink-muted">
                              {qty(line.quantity)} {line.unit}
                            </span>
                            {line.lots.length > 1 && (
                              <span className="text-ink-faint">
                                {' '}
                                ({breakdown(line.lots, line.unit)})
                              </span>
                            )}
                          </span>
                        </div>
                        {breakdownLabel(line.lots) && (
                          <p className="text-[9px] tabular-nums text-ink-faint">
                            {breakdownLabel(line.lots)}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ),
            },
          ],
        },
      ]}
    />
  );
}

function DayDetails({
  day,
  arm,
  onClose,
}: {
  day: DailyDay;
  arm: 'achieved' | 'wip';
  onClose: () => void;
}) {
  const status = dayStatus(day);

  return (
    <DetailsModal
      title={dayLabel(day.date)}
      subtitle={
        arm === 'achieved'
          ? 'Achieved — what each arm completed'
          : 'WIP — remainder carried to the next day'
      }
      status={status}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="h-8 px-4 rounded-lg bg-slate-700 text-[11px] font-bold text-white transition-colors hover:bg-slate-800"
        >
          Close
        </button>
      }
      sections={
        arm === 'achieved'
          ? [
              {
                title: 'Production',
                fields: [
                  { label: 'Finished output', value: qty(day.achieved.outputQty) },
                  { label: 'Ground quantity', value: qty(day.achieved.grindingQty) },
                  { label: 'Records', value: formatNumber(day.achieved.lines.length) },
                ],
              },
              {
                title: 'Ingredients issued',
                fields: [
                  {
                    label: 'Materials',
                    wide: true,
                    value:
                      day.achieved.ingredients.length === 0 ? (
                        '—'
                      ) : (
                        <div className="space-y-1">
                          {day.achieved.ingredients.map((line) => (
                            <div
                              key={line.materialId}
                              className="border-b border-line pb-1 last:border-0"
                            >
                              <span className="font-semibold">{line.name}</span>
                              <span className="text-ink-muted">
                                {' '}
                                {qty(line.quantity)} {line.unit}
                              </span>
                              {line.lots.length > 1 && (
                                <span className="text-ink-faint"> ({breakdown(line.lots, line.unit)})</span>
                              )}
                            </div>
                          ))}
                        </div>
                      ),
                  },
                ],
              },
              {
                title: 'Grinding inputs',
                fields: [
                  {
                    label: 'Materials ground',
                    wide: true,
                    value:
                      day.achieved.materials.length === 0 ? (
                        '—'
                      ) : (
                        <div className="space-y-1">
                          {day.achieved.materials.map((line) => (
                            <div key={line.materialId} className="border-b border-line pb-1 last:border-0">
                              <span className="font-semibold">{line.name}</span>{' '}
                              <span className="text-ink-muted">
                                {qty(line.quantity)} {line.unit}
                              </span>
                              {line.lots.length > 1 && (
                                <span className="text-ink-faint"> ({breakdown(line.lots, line.unit)})</span>
                              )}
                              {breakdownLabel(line.lots) && (
                                <p className="text-[9px] text-ink-faint tabular-nums">
                                  {breakdownLabel(line.lots)}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      ),
                  },
                ],
              },
              {
                title: 'Stage records',
                fields: [
                  {
                    label: 'Expected vs achieved',
                    wide: true,
                    value:
                      day.achieved.lines.length === 0 ? (
                        '—'
                      ) : (
                        <div className="space-y-1">
                          {day.achieved.lines.map((line) => (
                            <div
                              key={line.id}
                              className="flex items-center justify-between gap-2 border-b border-line pb-1 last:border-0"
                            >
                              <span className="min-w-0 truncate">
                                <span className="text-[9px] font-bold uppercase text-ink-faint">
                                  {line.stage}
                                </span>{' '}
                                {line.product}
                                {line.machine && (
                                  <span className="block text-[9px] font-medium text-ink-faint">
                                    {line.machine}
                                  </span>
                                )}
                              </span>
                              <span className="shrink-0 text-ink-muted">
                                {qty(line.achieved)} / {qty(line.expected)} {line.unit}
                              </span>
                            </div>
                          ))}
                        </div>
                      ),
                  },
                ],
              },
            ]
          : [
              {
                title: 'Carried forward',
                fields: [{ label: 'Total quantity', value: qty(day.wip.quantity) }],
              },
              {
                title: 'WIP by arm',
                fields: [
                  {
                    label: 'Remainder lines',
                    wide: true,
                    value:
                      day.wip.lines.length === 0 ? (
                        <span className="text-emerald-600 dark:text-emerald-300">Nothing outstanding.</span>
                      ) : (
                        <div className="space-y-1">
                          {day.wip.lines.map((line, index) => (
                            <div
                              key={`${line.arm}-${line.materialId ?? line.name}-${index}`}
                              className="border-b border-line pb-1 last:border-0"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <span className="min-w-0">
                                  <span className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">
                                    {ARM_LABEL[line.arm]}
                                  </span>{' '}
                                  <span className="font-semibold">{line.name}</span>{' '}
                                  <span className="text-ink-muted">
                                    {qty(line.quantity)} {line.unit}
                                  </span>
                                  {line.lots.length > 1 && (
                                    <span className="text-ink-faint"> ({breakdown(line.lots, line.unit)})</span>
                                  )}
                                </span>
                              </div>
                              {breakdownLabel(line.lots) && (
                                <p className="text-[9px] text-ink-faint tabular-nums">{breakdownLabel(line.lots)}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      ),
                  },
                ],
              },
            ]
      }
    />
  );
}
