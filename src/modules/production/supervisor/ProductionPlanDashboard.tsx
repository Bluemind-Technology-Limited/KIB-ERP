import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { axiosClient } from '../../../lib/axiosClient';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { PageDescription } from '../../../components/ui/PageDescription';
import PlanDetailView from './PlanDetailView';
import { formatNumber, formatPercent } from '../../../lib/format';

interface Plan {
  id: string;
  planNumber: string;
  status: string;
  scheduledFor: string;
  createdBy: { fullName: string };
  items: any[];
  executionStatus?: {
    totalItems: number;
    completionPercentage: number;
    plannedTotalQty: number;
    actualTotalQty: number;
    variancePercentage: number;
  };
}

const STATUS_BADGE: Record<string, string> = {
  SCHEDULED: 'bg-blue-600 text-white',
  IN_PROGRESS: 'bg-amber-600 text-white',
  COMPLETED: 'bg-emerald-600 text-white',
};

const statusBadge = (status: string) => STATUS_BADGE[status] ?? 'bg-slate-600 text-white';

const varianceBadge = (percent: number) =>
  percent > 5
    ? 'bg-rose-600 text-white'
    : percent < -5
      ? 'bg-amber-600 text-white'
      : 'bg-emerald-600 text-white';

export default function ProductionPlanDashboard() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'scheduled' | 'in-progress' | 'completed'>('all');
  const [searchParams, setSearchParams] = useSearchParams();
  /** Selected plan is kept in the URL so the header Back/Forward control can leave the detail view. */
  const selectedPlanId = searchParams.get('plan');
  const setSelectedPlanId = (id: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('plan', id);
    else next.delete('plan');
    setSearchParams(next);
  };

  useEffect(() => {
    const loadPlans = async () => {
      try {
        const status = filter === 'all' ? undefined : filter.toUpperCase().replace('-', '_');
        const res = await axiosClient.get('/supervisor/production-plans', {
          params: { status },
        });
        setPlans(res.data.plans ?? []);
        setError('');
      } catch (err: any) {
        setError(err?.response?.data?.error || 'Failed to load plans');
      } finally {
        setLoading(false);
      }
    };
    loadPlans();
  }, [filter]);

  if (selectedPlanId) {
    return <PlanDetailView planId={selectedPlanId} />;
  }

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink">Production Plans</h2>
          <PageDescription>Monitor and manage daily production schedules.</PageDescription>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['all', 'scheduled', 'in-progress', 'completed'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`h-8 rounded-lg px-3 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                filter === f
                  ? 'bg-[#EA4335] text-white'
                  : 'bg-surface-3 text-ink-muted hover:bg-surface-4 hover:text-ink-2'
              }`}
            >
              {f === 'all' ? 'All' : f.replace('-', ' ')}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-600 px-4 py-3 text-xs font-semibold text-white">{error}</div>
      )}

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {loading ? (
          <TableSkeleton cols={7} rows={5} hasAvatar={false} />
        ) : plans.length === 0 ? (
          <EmptyState title="No plans found" hint="Production plans will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3 font-bold">Plan</th>
                  <th className="px-4 py-3 font-bold">Scheduled</th>
                  <th className="px-4 py-3 font-bold">Items</th>
                  <th className="px-4 py-3 font-bold">Completion</th>
                  <th className="px-4 py-3 font-bold">Planned</th>
                  <th className="px-4 py-3 font-bold">Variance</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((plan) => {
                  const exec = plan.executionStatus;
                  const completion = exec?.completionPercentage ?? 0;
                  const variance = exec?.variancePercentage ?? 0;

                  return (
                    <tr
                      key={plan.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedPlanId(plan.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedPlanId(plan.id);
                        }
                      }}
                      className="cursor-pointer border-b border-line outline-none hover:bg-surface-2/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#EA4335]/40"
                    >
                      <td className="px-4 py-3">
                        <p className="tabular-nums text-[13px] font-bold text-ink">{plan.planNumber}</p>
                        <p className="mt-0.5 text-[10px] text-ink-faint">
                          {plan.createdBy?.fullName ?? '—'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-ink-2">
                        {plan.scheduledFor
                          ? new Date(plan.scheduledFor).toLocaleDateString()
                          : 'TBD'}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold tabular-nums text-ink-2">
                        {formatNumber(exec?.totalItems ?? plan.items?.length ?? 0)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold tabular-nums text-ink">
                            {formatNumber(completion, 1)}%
                          </span>
                          <div className="h-1 w-16 overflow-hidden rounded-full bg-surface-3">
                            <div
                              className="h-full bg-emerald-600"
                              style={{ width: `${Math.min(Math.max(completion, 0), 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold tabular-nums text-ink-2">
                        {formatNumber(Math.round(exec?.plannedTotalQty ?? 0))}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tabular-nums ${varianceBadge(variance)}`}
                        >
                          {variance > 0 ? '+' : ''}
                          {formatPercent(variance, 1)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full whitespace-nowrap px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusBadge(plan.status)}`}
                        >
                          {plan.status.replace('_', ' ')}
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
    </div>
  );
}
