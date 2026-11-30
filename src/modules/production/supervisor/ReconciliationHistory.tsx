import { useEffect, useState } from 'react';
import { axiosClient } from '../../../lib/axiosClient';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { DetailsModal } from '../../../components/ui/DetailsModal';
import { useAuthStore } from '../../../stores/useAuthStore';
import { formatNumber, formatPercent } from '../../../lib/format';

/** Shape returned by GET /supervisor/production-plans/:planId/reconciliation-history */
interface Reconciliation {
  id: string;
  productionPlanId: string;
  reconciliationDate: string;
  status: string;
  supervisor: { fullName: string } | null;
  plannedTotalQuantity: string | number;
  actualTotalQuantity: string | number;
  quantityVariance: string | number;
  variancePercentage: string | number;
  discrepancyNotes?: string | null;
}

const STATUS_BADGE: Record<string, string> = {
  VERIFIED: 'bg-emerald-600 text-white',
  FLAGGED: 'bg-rose-600 text-white',
  PENDING: 'bg-amber-600 text-white',
};

const varianceBadge = (percent: number) =>
  percent > 5
    ? 'bg-rose-600 text-white'
    : percent < -5
      ? 'bg-amber-600 text-white'
      : 'bg-emerald-600 text-white';

/**
 * Reconciliation history for one plan.
 *
 * Verify/flag is a sign-off, gated on `production:approve` (managers only), and
 * the creator cannot verify their own record — matching the server rules.
 */
export default function ReconciliationHistory({ planId }: { planId: string }) {
  const currentUser = useAuthStore((s) => s.user);
  const [reconciliations, setReconciliations] = useState<Reconciliation[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewing, setViewing] = useState<Reconciliation | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const canApprove = ['SUPER_ADMIN', 'PRODUCTION_MANAGER'].includes(currentUser?.role ?? '');

  useEffect(() => {
    const loadHistory = async () => {
      if (!planId) {
        setLoading(false);
        return;
      }
      try {
        const res = await axiosClient.get<{ reconciliations: Reconciliation[] }>(
          `/supervisor/production-plans/${planId}/reconciliation-history`
        );
        setReconciliations(res.data.reconciliations ?? []);
      } catch {
        // The page-level toast already reports the failure.
      } finally {
        setLoading(false);
      }
    };

    loadHistory();
  }, [planId, reloadKey]);

  const act = async (id: string, action: 'verify' | 'flag') => {
    setBusyId(id);
    try {
      await axiosClient.post(
        `/supervisor/daily-reconciliations/${id}/${action}`,
        {},
        { toast: { success: action === 'verify' ? 'Reconciliation verified' : 'Reconciliation flagged' } }
      );
      setViewing(null);
      setReloadKey((k) => k + 1);
    } catch {
      // toast handled globally
    } finally {
      setBusyId(null);
    }
  };

  const viewingPercent = viewing ? Number(viewing.variancePercentage ?? 0) : 0;
  const viewingPlanned = viewing ? Number(viewing.plannedTotalQuantity ?? 0) : 0;
  const viewingActual = viewing ? Number(viewing.actualTotalQuantity ?? 0) : 0;
  const viewingVariance = viewing ? Number(viewing.quantityVariance ?? 0) : 0;
  const viewingPending = viewing?.status === 'PENDING';

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="border-b border-line px-4 py-3">
        <h3 className="text-sm font-bold text-ink">Reconciliation history</h3>
        <p className="text-[10px] text-ink-muted">Daily sign-offs for this plan.</p>
      </div>

      {loading ? (
        <div className="space-y-2 p-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-3 w-16" />
            </div>
          ))}
        </div>
      ) : reconciliations.length === 0 ? (
        <EmptyState
          title="No reconciliations yet"
          hint="Create one with “Reconcile day” once production has been recorded."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-3 font-bold">Date</th>
                <th className="px-4 py-3 font-bold">Supervisor</th>
                <th className="px-4 py-3 font-bold">Planned</th>
                <th className="px-4 py-3 font-bold">Actual</th>
                <th className="px-4 py-3 font-bold">Variance</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {reconciliations.map((recon) => {
                const percent = Number(recon.variancePercentage ?? 0);
                const busy = busyId === recon.id;

                return (
                  <tr key={recon.id} className="border-b border-line last:border-0">
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="text-[13px] font-bold text-ink">
                        {new Date(recon.reconciliationDate).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="text-xs font-medium text-ink-2">
                        {recon.supervisor?.fullName ?? '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-ink-2">
                      {formatNumber(recon.plannedTotalQuantity, 2)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-ink-2">
                      {formatNumber(recon.actualTotalQuantity, 2)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tabular-nums ${varianceBadge(percent)}`}
                      >
                        {percent > 0 ? '+' : ''}
                        {formatPercent(percent, 1)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          STATUS_BADGE[recon.status] ?? 'bg-slate-600 text-white'
                        }`}
                      >
                        {recon.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewing(recon)}
                          className="rounded-md bg-slate-700 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-slate-800"
                        >
                          View
                        </button>
                        {canApprove && recon.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              onClick={() => act(recon.id, 'verify')}
                              disabled={busy}
                              className="rounded-md bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                            >
                              {busy ? 'Saving…' : 'Verify'}
                            </button>
                            <button
                              type="button"
                              onClick={() => act(recon.id, 'flag')}
                              disabled={busy}
                              className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
                            >
                              Flag
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {viewing && (
        <DetailsModal
          title={new Date(viewing.reconciliationDate).toLocaleDateString()}
          subtitle={`Signed off by ${viewing.supervisor?.fullName ?? '—'}`}
          status={{
            label: viewing.status,
            className: STATUS_BADGE[viewing.status] ?? 'bg-slate-600 text-white',
          }}
          onClose={() => setViewing(null)}
          sections={[
            {
              title: 'Quantities',
              fields: [
                { label: 'Planned', value: formatNumber(viewingPlanned, 2) },
                { label: 'Actual', value: formatNumber(viewingActual, 2) },
                {
                  label: 'Variance',
                  value: `${viewingVariance > 0 ? '+' : ''}${formatNumber(viewingVariance, 2)}`,
                },
                {
                  label: 'Variance %',
                  value: `${viewingPercent > 0 ? '+' : ''}${formatPercent(viewingPercent, 1)}`,
                },
              ],
            },
            {
              title: 'Notes',
              fields: [{ label: 'Discrepancy notes', wide: true, value: viewing.discrepancyNotes ?? '—' }],
            },
          ]}
          footer={
            <>
              <button
                type="button"
                onClick={() => setViewing(null)}
                className="h-8 rounded-lg bg-slate-700 px-4 text-[11px] font-bold text-white transition-colors hover:bg-slate-800"
              >
                Close
              </button>
              {canApprove && viewingPending && (
                <>
                  <button
                    type="button"
                    onClick={() => act(viewing.id, 'flag')}
                    disabled={busyId === viewing.id}
                    className="h-8 rounded-lg bg-rose-600 px-4 text-[11px] font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
                  >
                    Flag issue
                  </button>
                  <button
                    type="button"
                    onClick={() => act(viewing.id, 'verify')}
                    disabled={busyId === viewing.id}
                    className="h-8 rounded-lg bg-emerald-600 px-4 text-[11px] font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Verify
                  </button>
                </>
              )}
            </>
          }
        />
      )}
    </div>
  );
}
