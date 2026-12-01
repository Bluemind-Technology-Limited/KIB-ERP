import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Boxes,
  Loader,
  MoveRight,
  PackageCheck,
  RefreshCw,
  Route,
} from 'lucide-react';
import { axiosClient } from '../../../lib/axiosClient';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Modal } from '../../../components/ui/Modal';
import { PageDescription } from '../../../components/ui/PageDescription';
import { formatNumber } from '../../../lib/format';
import { Pagination } from '../../../components/ui/Pagination';
import { usePagination } from '../../../hooks/usePagination';

type Station = 'INGREDIENT' | 'GRINDING' | 'PRODUCTION';

interface WipEntry {
  id: string;
  productionPlanId: string;
  planItemId?: string | null;
  productionDate: string;
  productName?: string | null;
  batchNumber?: string | null;
  batchLotId?: string | null;
  materialId?: string | null;
  originStation: Station;
  destinationStation: Station | null;
  expectedQuantity: string | number;
  completedQuantity: string | number;
  transferredQuantity: string | number;
  remainingQuantity: string | number;
  unitOfMeasure: string;
  /** Expected yield of one batch, from the formulation (e.g. 5 cartons). */
  batchSize?: number | null;
  /** Unit that batch size is expressed in (e.g. "carton"). */
  batchUnit?: string | null;
  status: 'OPEN' | 'PARTIAL' | 'TRANSFERRED' | 'CLOSED';
  notes?: string | null;
  createdAt: string;
  productionPlan?: { id: string; planNumber: string; status: string; scheduledFor?: string | null } | null;
}

const STATION_LABEL: Record<Station, string> = {
  INGREDIENT: 'Ingredients',
  GRINDING: 'Grinding',
  PRODUCTION: 'Production',
};

const statusStyles: Record<string, string> = {
  OPEN: 'bg-amber-600 text-white',
  PARTIAL: 'bg-blue-600 text-white',
  TRANSFERRED: 'bg-emerald-600 text-white',
  CLOSED: 'bg-slate-600 text-white',
};

function apiError(err: any, fallback: string) {
  return err?.response?.data?.error || err?.message || fallback;
}

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * The other side of the batch conversion.
 *
 * Grinding rows are counted in **batches**, so they show the finished units
 * those batches make (148 batch → 740 carton). Rows already in finished units
 * show the batch count instead.
 */
function otherUnitLine(entry: WipEntry, value: string | number): string | null {
  const size = Number(entry.batchSize ?? 0);
  const quantity = Number(value);
  if (!entry.batchSize || size <= 0 || !Number.isFinite(quantity)) return null;
  const unit = String(entry.unitOfMeasure ?? '').trim().toLowerCase();
  if (unit === 'batch' || unit === 'batches') {
    return `${formatNumber(quantity * size, 2)} ${entry.batchUnit ?? 'carton'}`;
  }
  return `${formatNumber(quantity / size, 2)} batch`;
}

export default function WorkInProgress({ searchQuery = '' }: { searchQuery?: string }) {
  const [entries, setEntries] = useState<WipEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [stationFilter, setStationFilter] = useState('');
  const [transferTarget, setTransferTarget] = useState<WipEntry | null>(null);
  const [transferQty, setTransferQty] = useState('');
  const [transferNotes, setTransferNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get<{ entries: WipEntry[] }>('/production-line/wip', {
        params: {
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          station: stationFilter || undefined,
        },
      });
      setEntries(res.data.entries || []);
      setError('');
    } catch (err: any) {
      setError(apiError(err, 'Failed to load carryover / WIP records'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, stationFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return entries;
    return entries.filter((entry) =>
      [
        entry.productionPlan?.planNumber,
        entry.productName,
        entry.batchNumber,
        entry.notes,
        STATION_LABEL[entry.originStation],
        entry.destinationStation ? STATION_LABEL[entry.destinationStation] : '',
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    );
  }, [entries, searchQuery]);

  const { page, totalPages, total, pageItems, setPage } = usePagination(visible);

  const totals = useMemo(
    () =>
      entries.reduce(
        (acc, entry) => {
          acc.remaining += Number(entry.remainingQuantity);
          acc.transferred += Number(entry.transferredQuantity);
          if (entry.status === 'OPEN' || entry.status === 'PARTIAL') acc.active += 1;
          if (entry.status === 'CLOSED' || entry.status === 'TRANSFERRED') acc.closed += 1;
          return acc;
        },
        { remaining: 0, transferred: 0, active: 0, closed: 0 }
      ),
    [entries]
  );

  const openTransfer = (entry: WipEntry) => {
    setTransferTarget(entry);
    setTransferQty(String(entry.remainingQuantity));
    setTransferNotes('');
    setModalError('');
  };

  const submitTransfer = async () => {
    if (!transferTarget) return;
    const quantity = Number(transferQty);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setModalError('Enter a quantity greater than zero.');
      return;
    }
    if (quantity > Number(transferTarget.remainingQuantity)) {
      setModalError(`Only ${transferTarget.remainingQuantity} ${transferTarget.unitOfMeasure} is outstanding.`);
      return;
    }

    setSaving(true);
    try {
      await axiosClient.post(`/production-line/wip/${transferTarget.id}/transfer`, {
        quantity,
        notes: transferNotes || undefined,
      });
      setTransferTarget(null);
      await load();
    } catch (err: any) {
      setModalError(apiError(err, 'Failed to transfer the outstanding quantity'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink">Carryover / Work in Progress</h2>
          <PageDescription>
            Material and production that has not yet reached the next station. WIP is never counted as completed output.
          </PageDescription>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 h-9 text-xs font-semibold text-ink-2 hover:bg-surface-2 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Active WIP records', value: formatNumber(totals.active), icon: Route, tone: 'text-amber-600 dark:text-amber-300' },
          { label: 'Outstanding quantity', value: formatNumber(totals.remaining), icon: Boxes, tone: 'text-[#EA4335]' },
          { label: 'Transferred to next station', value: formatNumber(totals.transferred), icon: MoveRight, tone: 'text-[#00B4D8]' },
          { label: 'Closed carryovers', value: formatNumber(totals.closed), icon: PackageCheck, tone: 'text-emerald-600 dark:text-emerald-300' },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-line bg-surface p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">{card.label}</p>
              <card.icon className={`h-4 w-4 ${card.tone}`} />
            </div>
            <p className={`text-lg font-bold ${card.tone}`}>{card.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-lg border border-line bg-surface px-3 text-xs focus:outline-none focus:border-[#EA4335]"
        >
          <option value="ACTIVE">Active (open / partial)</option>
          <option value="OPEN">Open only</option>
          <option value="PARTIAL">Partially transferred</option>
          <option value="TRANSFERRED">Transferred</option>
          <option value="CLOSED">Closed</option>
          <option value="ALL">All records</option>
        </select>
        <select
          value={stationFilter}
          onChange={(e) => setStationFilter(e.target.value)}
          className="h-9 rounded-lg border border-line bg-surface px-3 text-xs focus:outline-none focus:border-[#EA4335]"
        >
          <option value="">All stations</option>
          <option value="INGREDIENT">Ingredients Station</option>
          <option value="GRINDING">Grinding Station</option>
          <option value="PRODUCTION">Production Station</option>
        </select>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {loading ? (
          <TableSkeleton rows={6} cols={8} />
        ) : visible.length === 0 ? (
          <EmptyState
            title="No carryover records"
            hint="WIP appears when a station has quantity that has not moved to the next station."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-faint">
                  <th className="px-4 py-3 font-semibold">Production order</th>
                  <th className="px-4 py-3 font-semibold">Product / material</th>
                  <th className="px-4 py-3 font-semibold">Flow</th>
                  <th className="px-4 py-3 font-semibold">Expected</th>
                  <th className="px-4 py-3 font-semibold">Completed</th>
                  <th className="px-4 py-3 font-semibold">Transferred</th>
                  <th className="px-4 py-3 font-semibold">Remaining</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((entry) => {
                  const active = entry.status === 'OPEN' || entry.status === 'PARTIAL';
                  return (
                    <tr key={entry.id} className="border-b border-line hover:bg-surface-2/50">
                      <td className="px-4 py-3">
                        <p className="text-[11px] font-bold text-ink">
                          {entry.productionPlan?.planNumber ?? '—'}
                        </p>
                        <p className="text-[10px] text-ink-faint">{dateLabel(entry.productionDate)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[11px] font-semibold text-ink-2">
                          {entry.productName ?? 'Ingredient requirement'}
                        </p>
                        {entry.batchNumber && (
                          <p className="text-[10px] font-mono text-ink-faint">Batch {entry.batchNumber}</p>
                        )}
                        {entry.notes && <p className="text-[10px] text-ink-faint">{entry.notes}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-ink-muted">
                          {STATION_LABEL[entry.originStation]}
                          {entry.destinationStation && (
                            <>
                              <ArrowRight className="h-3 w-3 text-ink-faint" />
                              {STATION_LABEL[entry.destinationStation]}
                            </>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-ink-muted">
                        <span className="block">
                          {formatNumber(entry.expectedQuantity)} {entry.unitOfMeasure}
                        </span>
                        {otherUnitLine(entry, entry.expectedQuantity) && (
                          <span className="block text-[9px] text-ink-faint">
                            = {otherUnitLine(entry, entry.expectedQuantity)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-ink-muted">
                        <span className="block">
                          {formatNumber(entry.completedQuantity)} {entry.unitOfMeasure}
                        </span>
                        {otherUnitLine(entry, entry.completedQuantity) && (
                          <span className="block text-[9px] text-ink-faint">
                            = {otherUnitLine(entry, entry.completedQuantity)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-ink-muted">
                        {formatNumber(entry.transferredQuantity)} {entry.unitOfMeasure}
                      </td>
                      <td className="px-4 py-3 text-[11px] font-bold text-amber-600 dark:text-amber-300">
                        <span className="block">
                          {formatNumber(entry.remainingQuantity)} {entry.unitOfMeasure}
                        </span>
                        {otherUnitLine(entry, entry.remainingQuantity) && (
                          <span className="block text-[9px] font-semibold text-ink-faint">
                            = {otherUnitLine(entry, entry.remainingQuantity)} · 1 batch ={' '}
                            {formatNumber(entry.batchSize ?? 0)} {entry.batchUnit ?? entry.unitOfMeasure}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                            statusStyles[entry.status] ?? 'bg-slate-600 text-white'
                          }`}
                        >
                          {entry.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {active ? (
                          <button
                            onClick={() => openTransfer(entry)}
                            className="rounded-md bg-sky-600 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-sky-700"
                          >
                            Transfer
                          </button>
                        ) : (
                          <span className="text-[10px] text-ink-faint">—</span>
                        )}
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

      {transferTarget && (
        <Modal onClose={() => setTransferTarget(null)}>
          <div className="w-full max-w-md rounded-xl border border-line bg-surface p-5 shadow-xl">
            <h3 className="text-sm font-bold text-ink">Transfer outstanding quantity</h3>
            <p className="mt-1 text-[11px] text-ink-muted">
              {transferTarget.productionPlan?.planNumber ?? 'Plan'} ·{' '}
              {STATION_LABEL[transferTarget.originStation]}
              {transferTarget.destinationStation
                ? ` → ${STATION_LABEL[transferTarget.destinationStation]}`
                : ''}
            </p>
            <p className="mt-2 text-[11px] font-semibold text-amber-600 dark:text-amber-300">
              Outstanding: {formatNumber(transferTarget.remainingQuantity)} {transferTarget.unitOfMeasure}
              {otherUnitLine(transferTarget, transferTarget.remainingQuantity) && (
                <span className="text-ink-faint">
                  {' '}
                  · {otherUnitLine(transferTarget, transferTarget.remainingQuantity)} · 1 batch ={' '}
                  {formatNumber(transferTarget.batchSize ?? 0)}{' '}
                  {transferTarget.batchUnit ?? transferTarget.unitOfMeasure}
                </span>
              )}
            </p>

            <div className="mt-4 space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                  Quantity to transfer
                </label>
                <input
                  type="number"
                  min="0.0001"
                  step="any"
                  value={transferQty}
                  onChange={(e) => setTransferQty(e.target.value)}
                  className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                  Notes (optional)
                </label>
                <textarea
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-line px-3 py-2 text-xs focus:outline-none focus:border-[#EA4335]"
                  placeholder="Reason or hand-off notes"
                />
              </div>
              {modalError && <p className="text-[11px] text-rose-600 dark:text-rose-300">{modalError}</p>}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setTransferTarget(null)}
                className="h-9 rounded-lg border border-line px-4 text-xs font-semibold text-ink-muted hover:bg-surface-2"
              >
                Cancel
              </button>
              <button
                onClick={submitTransfer}
                disabled={saving}
                className="flex h-9 items-center gap-2 rounded-lg bg-[#EA4335] px-4 text-xs font-semibold text-white hover:bg-[#d3362a] disabled:opacity-50"
              >
                {saving ? <Loader className="h-3.5 w-3.5 animate-spin" /> : <MoveRight className="h-3.5 w-3.5" />}
                Transfer
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
