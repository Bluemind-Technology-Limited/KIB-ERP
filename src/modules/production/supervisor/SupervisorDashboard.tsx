import { useEffect, useState } from 'react';
import { axiosClient } from '../../../lib/axiosClient';
import { Skeleton } from '../../../components/ui/Skeleton';
import { PageDescription } from '../../../components/ui/PageDescription';
import ProductionPlanDashboard from './ProductionPlanDashboard';
import { formatNumber } from '../../../lib/format';

interface DashboardData {
  totalPlans: number;
  activePlans: number;
  completedToday: number;
  pendingReconciliations: number;
  allocationMetrics: {
    scheduled: number;
    inProgress: number;
    completed: number;
  };
  reconciliationMetrics: {
    verified: number;
    flagged: number;
    pending: number;
  };
}

function StatRow({ label, value, tone }: { label: string; value: number; tone?: 'up' | 'down' }) {
  const toneClass =
    tone === 'up'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'down'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-ink';

  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-0">
      <dt className="text-[11px] font-medium text-ink-muted">{label}</dt>
      <dd className={`text-xs font-bold tabular-nums ${toneClass}`}>{formatNumber(value)}</dd>
    </div>
  );
}

export default function SupervisorDashboard() {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const res = await axiosClient.get('/supervisor/dashboard');
        setDashboardData(res.data);
      } catch (err: any) {
        // Page-level toast reports failures; keep the last good snapshot.
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
    const interval = setInterval(loadDashboard, 30000);
    return () => clearInterval(interval);
  }, []);

  const allocation = dashboardData?.allocationMetrics;
  const reconciliation = dashboardData?.reconciliationMetrics;

  return (
    <div className="w-full mx-auto space-y-6">
      <div className="min-w-0">
        <h2 className="text-xl font-bold tracking-tight text-ink">Production Supervisor</h2>
        <PageDescription>
          Batch allocations, machine scheduling and daily reconciliation across active plans.
        </PageDescription>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-line bg-surface p-3">
              <Skeleton className="mb-2 h-2.5 w-24" />
              <Skeleton className="h-6 w-12" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-xl border border-line bg-surface p-3">
            <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Total plans</p>
            <p className="text-2xl font-bold leading-tight tabular-nums text-ink">
              {formatNumber(dashboardData?.totalPlans ?? 0)}
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-3">
            <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Active</p>
            <p className="text-2xl font-bold leading-tight tabular-nums text-amber-600 dark:text-amber-400">
              {formatNumber(dashboardData?.activePlans ?? 0)}
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-3">
            <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Completed today</p>
            <p className="text-2xl font-bold leading-tight tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatNumber(dashboardData?.completedToday ?? 0)}
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-3">
            <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Pending reconcile</p>
            <p className="text-2xl font-bold leading-tight tabular-nums text-rose-600 dark:text-rose-400">
              {formatNumber(dashboardData?.pendingReconciliations ?? 0)}
            </p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-line bg-surface">
        <div className="grid grid-cols-1 divide-y divide-line md:grid-cols-2 md:divide-x md:divide-y-0">
          <section className="p-4">
            <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
              Batch allocations
            </h3>
            <dl>
              <StatRow label="Scheduled" value={allocation?.scheduled ?? 0} />
              <StatRow label="In progress" value={allocation?.inProgress ?? 0} />
              <StatRow label="Completed" value={allocation?.completed ?? 0} tone="up" />
            </dl>
          </section>
          <section className="p-4">
            <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
              Reconciliations
            </h3>
            <dl>
              <StatRow label="Pending" value={reconciliation?.pending ?? 0} />
              <StatRow label="Verified" value={reconciliation?.verified ?? 0} tone="up" />
              <StatRow label="Flagged" value={reconciliation?.flagged ?? 0} tone="down" />
            </dl>
          </section>
        </div>
      </div>

      <ProductionPlanDashboard />
    </div>
  );
}
