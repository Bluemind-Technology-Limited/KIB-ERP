import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { axiosClient } from '../../../lib/axiosClient';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { DetailsModal } from '../../../components/ui/DetailsModal';
import { PageDescription } from '../../../components/ui/PageDescription';
import { Pagination } from '../../../components/ui/Pagination';
import { usePagination } from '../../../hooks/usePagination';
import { formatNumber, formatPercent } from '../../../lib/format';

interface AuditEntry {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  actor: { id: string; fullName: string };
  timestamp: string;
  reason?: string;
}

interface EntityTimeline {
  entityId: string;
  entityType: string;
  timeline: AuditEntry[];
  totalEvents: number;
}

interface ActivityItem {
  id: string;
  userId: string;
  userName: string;
  activityType: string;
  module: string;
  description?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  timestamp: string;
}

interface UserActivity {
  userId: string;
  userName: string;
  actionsCount: number;
  lastAction: string;
  activeDays: string[];
  types: Array<{ type: string; count: number }>;
  modules: Array<{ module: string; count: number }>;
  recent: ActivityItem[];
}

interface ApprovalMetrics {
  totalApprovals: number;
  totalRejections: number;
  averageApprovalTime: number;
  approvalRate: number;
  entityCounts: Record<string, number>;
}

interface ProductionMetrics {
  totalCompleted: number;
  totalInProgress?: number;
  totalCancelled?: number;
  averageYield: number;
  averageWaste: number;
  completionRate: number;
  averageLeadTime: number;
}

// Solid, single-colour badges — no borders or washed-out tints.
const ENTITY_BADGE: Record<string, string> = {
  Requisition: 'bg-blue-600 text-white',
  PurchaseOrder: 'bg-purple-600 text-white',
  GoodsReceipt: 'bg-emerald-600 text-white',
  ProductionOrder: 'bg-amber-600 text-white',
  Bom: 'bg-pink-600 text-white',
};

const ACTIVITY_BADGE: Record<string, string> = {
  CREATE: 'bg-emerald-600 text-white',
  UPDATE: 'bg-sky-600 text-white',
  DELETE: 'bg-rose-600 text-white',
  APPROVE: 'bg-emerald-700 text-white',
  REJECT: 'bg-rose-700 text-white',
  ADJUST: 'bg-amber-600 text-white',
  TRANSFER: 'bg-indigo-600 text-white',
  PAGE_VISIT: 'bg-slate-600 text-white',
};

const entityBadge = (type: string) => ENTITY_BADGE[type] ?? 'bg-slate-600 text-white';
const activityBadge = (type: string) => ACTIVITY_BADGE[type] ?? 'bg-slate-600 text-white';
const entityLabel = (type: string) => type.replace(/([a-z])([A-Z])/g, '$1 $2');

const shortId = (id: string) => (id.length > 10 ? `${id.slice(0, 8)}…` : id);
const fmtDateTime = (value: string) => new Date(value).toLocaleString();
const fmtDate = (value: string) => new Date(value).toLocaleDateString();
const fmtTime = (value: string) =>
  new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function latestEntry(timeline: EntityTimeline): AuditEntry | null {
  return timeline.timeline.reduce<AuditEntry | null>((latest, entry) => {
    if (!latest) return entry;
    return new Date(entry.timestamp) > new Date(latest.timestamp) ? entry : latest;
  }, null);
}

function MetricRow({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: ReactNode;
  tone?: 'default' | 'up' | 'down';
}) {
  const toneClass =
    tone === 'up'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'down'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-ink';

  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-0">
      <dt className="text-[11px] font-medium text-ink-muted">{label}</dt>
      <dd className={`text-xs font-bold tabular-nums ${toneClass}`}>{value}</dd>
    </div>
  );
}

export default function AuditTrail() {
  const [tab, setTab] = useState<'activity' | 'entities' | 'users' | 'metrics'>('activity');
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [entities, setEntities] = useState<EntityTimeline[]>([]);
  const [users, setUsers] = useState<UserActivity[]>([]);
  const [approvalMetrics, setApprovalMetrics] = useState<ApprovalMetrics | null>(null);
  const [productionMetrics, setProductionMetrics] = useState<ProductionMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [viewingActivity, setViewingActivity] = useState<ActivityItem | null>(null);
  const [viewingEntity, setViewingEntity] = useState<EntityTimeline | null>(null);
  const [viewingUser, setViewingUser] = useState<UserActivity | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [activityRes, entityRes, approvalRes, prodRes] = await Promise.all([
        axiosClient.get<{ activities: ActivityItem[] }>('/audits/user-activities', {
          params: { limit: 100, days: 30 },
        }),
        axiosClient.get<{ activities: EntityTimeline[] }>('/audits/system-activity', {
          params: { limit: 100 },
        }),
        axiosClient.get<{ metrics: ApprovalMetrics }>('/audits/metrics/approval-velocity'),
        axiosClient.get<{ metrics: ProductionMetrics }>('/audits/metrics/production'),
      ]);

      const activityRows = activityRes.data.activities ?? [];
      setActivities(activityRows);
      setEntities(entityRes.data.activities ?? []);
      setApprovalMetrics(approvalRes.data.metrics);
      setProductionMetrics(prodRes.data.metrics);

      // Aggregate the activity feed per user for the Users tab.
      const userMap = new Map<
        string,
        {
          userId: string;
          userName: string;
          actionsCount: number;
          lastAction: string;
          days: Set<string>;
          types: Map<string, number>;
          modules: Map<string, number>;
          recent: ActivityItem[];
        }
      >();

      for (const activity of activityRows) {
        let user = userMap.get(activity.userId);
        if (!user) {
          user = {
            userId: activity.userId,
            userName: activity.userName,
            actionsCount: 0,
            lastAction: activity.timestamp,
            days: new Set(),
            types: new Map(),
            modules: new Map(),
            recent: [],
          };
          userMap.set(activity.userId, user);
        }
        user.actionsCount++;
        if (new Date(activity.timestamp) > new Date(user.lastAction)) {
          user.lastAction = activity.timestamp;
        }
        user.days.add(new Date(activity.timestamp).toISOString().slice(0, 10));
        user.types.set(activity.activityType, (user.types.get(activity.activityType) ?? 0) + 1);
        user.modules.set(activity.module, (user.modules.get(activity.module) ?? 0) + 1);
        if (user.recent.length < 10) user.recent.push(activity);
      }

      const toSorted = (map: Map<string, number>) =>
        [...map.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);

      setUsers(
        [...userMap.values()]
          .map((u) => ({
            userId: u.userId,
            userName: u.userName,
            actionsCount: u.actionsCount,
            lastAction: u.lastAction,
            activeDays: [...u.days].sort().reverse(),
            types: toSorted(u.types).map(({ key, count }) => ({ type: key, count })),
            modules: toSorted(u.modules).map(({ key, count }) => ({ module: key, count })),
            recent: u.recent,
          }))
          .sort((a, b) => b.actionsCount - a.actionsCount)
      );

      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load audit trail');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const sortedEntities = [...entities].sort((a, b) => {
    const aLatest = latestEntry(a)?.timestamp ?? '';
    const bLatest = latestEntry(b)?.timestamp ?? '';
    return bLatest.localeCompare(aLatest);
  });

  const activityPage = usePagination(activities, 'auditActivityPage');
  const entityPage = usePagination(sortedEntities, 'auditEntityPage');
  const userPage = usePagination(users, 'auditUserPage');

  const approvalRate = approvalMetrics?.approvalRate ?? 0;
  const rejectionRate = approvalMetrics ? 100 - approvalRate : 0;

  const approvalsTotal = approvalMetrics?.totalApprovals ?? 0;
  const rejectionsTotal = approvalMetrics?.totalRejections ?? 0;
  const decisionsTotal = approvalsTotal + rejectionsTotal;

  const completedCount = productionMetrics?.totalCompleted ?? 0;
  const inProgressCount = productionMetrics?.totalInProgress ?? 0;
  const cancelledCount = productionMetrics?.totalCancelled ?? 0;
  const plansTotal = completedCount + inProgressCount + cancelledCount;

  return (
    <div className="w-full mx-auto space-y-6">
      <div className="min-w-0">
        <h2 className="text-xl font-bold tracking-tight text-ink">Audit Trail</h2>
        <PageDescription>
          Every recorded activity, entity lifecycle, user footprint and approval/production trend —
          last 30 days.
        </PageDescription>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-600 px-4 py-3 text-xs font-semibold text-white">{error}</div>
      )}

      {/* Overview */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-3">
          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Recorded actions</p>
          <p className="text-2xl font-bold leading-tight text-ink">{formatNumber(activities.length)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3">
          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Active users</p>
          <p className="text-2xl font-bold leading-tight text-ink">{formatNumber(users.length)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3">
          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Approvals</p>
          <p className="text-2xl font-bold leading-tight text-ink">
            {formatNumber(approvalMetrics?.totalApprovals ?? 0)}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3">
          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">Approval rate</p>
          <p className="text-2xl font-bold leading-tight text-emerald-600 dark:text-emerald-400">
            {formatPercent(approvalRate)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'activity', label: 'Activity Log', count: activities.length },
            { key: 'entities', label: 'Entities', count: entities.length },
            { key: 'users', label: 'Users', count: users.length },
            { key: 'metrics', label: 'Metrics' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-bold uppercase tracking-wider transition-colors ${
              tab === item.key
                ? 'bg-[#EA4335] text-white'
                : 'bg-surface-3 text-ink-muted hover:bg-surface-4 hover:text-ink-2'
            }`}
          >
            {item.label}
            {'count' in item && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                  tab === item.key ? 'bg-white/20 text-white' : 'bg-surface text-ink-muted'
                }`}
              >
                {formatNumber(item.count)}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Activity Log */}
      {tab === 'activity' && (
        <div className="bg-surface border border-line rounded-xl overflow-hidden">
          {loading ? (
            <TableSkeleton cols={6} rows={6} />
          ) : activities.length === 0 ? (
            <EmptyState title="No activity recorded yet." hint="User actions will appear here." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                      <th className="px-4 py-3 font-bold">When</th>
                      <th className="px-4 py-3 font-bold">User</th>
                      <th className="px-4 py-3 font-bold">Action</th>
                      <th className="px-4 py-3 font-bold">Module</th>
                      <th className="px-4 py-3 font-bold">Description</th>
                      <th className="px-4 py-3 text-right font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activityPage.pageItems.map((activity) => (
                      <tr key={activity.id} className="border-b border-line hover:bg-surface-2/50">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-[11px] font-semibold text-ink-2">
                            {fmtDate(activity.timestamp)}
                          </span>
                          <p className="text-[10px] text-ink-faint">{fmtTime(activity.timestamp)}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-[13px] font-bold text-ink">{activity.userName}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${activityBadge(
                              activity.activityType
                            )}`}
                          >
                            {activity.activityType}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            {activity.module}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p
                            className="truncate text-xs font-medium text-ink-2 max-w-[360px]"
                            title={activity.description ?? ''}
                          >
                            {activity.description ?? '—'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setViewingActivity(activity)}
                            className="rounded-md bg-slate-700 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-slate-800"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={activityPage.page}
                totalPages={activityPage.totalPages}
                total={activityPage.total}
                onChange={activityPage.setPage}
              />
            </>
          )}
        </div>
      )}

      {/* Entities */}
      {tab === 'entities' && (
        <div className="bg-surface border border-line rounded-xl overflow-hidden">
          {loading ? (
            <TableSkeleton cols={5} rows={6} />
          ) : sortedEntities.length === 0 ? (
            <EmptyState title="No entity activity found." hint="Created entities will appear here." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                      <th className="px-4 py-3 font-bold">Entity</th>
                      <th className="px-4 py-3 font-bold">Events</th>
                      <th className="px-4 py-3 font-bold">Latest activity</th>
                      <th className="px-4 py-3 font-bold">Actor</th>
                      <th className="px-4 py-3 text-right font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entityPage.pageItems.map((entity) => {
                      const latest = latestEntry(entity);
                      return (
                        <tr key={`${entity.entityType}-${entity.entityId}`} className="border-b border-line hover:bg-surface-2/50">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${entityBadge(
                                  entity.entityType
                                )}`}
                              >
                                {entityLabel(entity.entityType)}
                              </span>
                              <span className="tabular-nums text-[10px] text-ink-faint">
                                {shortId(entity.entityId)}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="text-[13px] font-bold text-ink">
                              {formatNumber(entity.totalEvents)}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="text-[11px] font-semibold text-ink-2">
                              {latest?.action ?? '—'}
                            </span>
                            <p className="text-[10px] text-ink-faint">
                              {latest ? fmtDateTime(latest.timestamp) : '—'}
                            </p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="text-xs font-medium text-ink-2">
                              {latest?.actor.fullName ?? '—'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setViewingEntity(entity)}
                              className="rounded-md bg-slate-700 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-slate-800"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={entityPage.page}
                totalPages={entityPage.totalPages}
                total={entityPage.total}
                onChange={entityPage.setPage}
              />
            </>
          )}
        </div>
      )}

      {/* Users */}
      {tab === 'users' && (
        <div className="bg-surface border border-line rounded-xl overflow-hidden">
          {loading ? (
            <TableSkeleton cols={6} rows={6} />
          ) : users.length === 0 ? (
            <EmptyState title="No user activity yet." hint="User actions will appear here." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                      <th className="px-4 py-3 font-bold">User</th>
                      <th className="px-4 py-3 font-bold">Actions</th>
                      <th className="px-4 py-3 font-bold">Active days</th>
                      <th className="px-4 py-3 font-bold">Top module</th>
                      <th className="px-4 py-3 font-bold">Last active</th>
                      <th className="px-4 py-3 text-right font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {userPage.pageItems.map((user) => (
                      <tr key={user.userId} className="border-b border-line hover:bg-surface-2/50">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-[13px] font-bold text-ink">{user.userName}</span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-[13px] font-bold text-ink">
                            {formatNumber(user.actionsCount)}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-[11px] font-semibold text-ink-2">
                            {formatNumber(user.activeDays.length)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {user.modules[0] ? (
                            <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                              {user.modules[0].module}
                            </span>
                          ) : (
                            <span className="text-[10px] text-ink-faint">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-[11px] font-semibold text-ink-2">
                            {fmtDate(user.lastAction)}
                          </span>
                          <p className="text-[10px] text-ink-faint">{fmtTime(user.lastAction)}</p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setViewingUser(user)}
                            className="rounded-md bg-slate-700 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-slate-800"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={userPage.page}
                totalPages={userPage.totalPages}
                total={userPage.total}
                onChange={userPage.setPage}
              />
            </>
          )}
        </div>
      )}

      {/* Metrics */}
      {tab === 'metrics' && (
        <div className="rounded-xl border border-line bg-surface">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-ink">Performance report</h3>
              <p className="text-[10px] text-ink-muted">Approvals and production over the last 30 days.</p>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
              Rolling 30 days
            </span>
          </div>

          <div className="grid grid-cols-1 divide-y divide-line md:grid-cols-2 md:divide-x md:divide-y-0">
            {/* Approvals */}
            <section className="p-4">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                    Approvals
                  </h4>
                  <p className="mt-0.5 text-[10px] text-ink-faint">Requisition and GRN decisions</p>
                </div>
                <p className="text-2xl font-bold leading-none tabular-nums text-ink">
                  {decisionsTotal > 0 ? formatPercent(approvalRate) : '—'}
                </p>
              </div>

              {decisionsTotal > 0 ? (
                <>
                  <div className="flex h-1.5 overflow-hidden rounded-full bg-surface-3">
                    <div className="bg-emerald-600" style={{ width: `${approvalRate}%` }} />
                    <div className="bg-rose-600" style={{ width: `${rejectionRate}%` }} />
                  </div>
                  <p className="mt-1.5 text-[10px] text-ink-faint">
                    {formatNumber(approvalsTotal)} approved · {formatNumber(rejectionsTotal)} rejected
                  </p>
                </>
              ) : (
                <p className="rounded-md bg-surface-2 px-3 py-2 text-[10px] font-medium text-ink-muted">
                  No approvals or rejections recorded in this period.
                </p>
              )}

              <dl className="mt-4">
                <MetricRow label="Total approvals" value={formatNumber(approvalsTotal)} tone="up" />
                <MetricRow label="Total rejections" value={formatNumber(rejectionsTotal)} tone="down" />
                <MetricRow
                  label="Average approval time"
                  value={
                    approvalsTotal > 0
                      ? `${formatNumber(approvalMetrics?.averageApprovalTime ?? 0, 1)} hrs`
                      : '—'
                  }
                />
                <MetricRow
                  label="Requisitions decided"
                  value={formatNumber(approvalMetrics?.entityCounts?.requisitions ?? 0)}
                />
                <MetricRow
                  label="Goods receipts decided"
                  value={formatNumber(approvalMetrics?.entityCounts?.goodsReceipts ?? 0)}
                />
              </dl>
            </section>

            {/* Production */}
            <section className="p-4">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                    Production
                  </h4>
                  <p className="mt-0.5 text-[10px] text-ink-faint">Plans started in the period</p>
                </div>
                <p className="text-2xl font-bold leading-none tabular-nums text-ink">
                  {plansTotal > 0 ? formatPercent(productionMetrics?.completionRate ?? 0) : '—'}
                </p>
              </div>

              {plansTotal > 0 ? (
                <>
                  <div className="flex h-1.5 overflow-hidden rounded-full bg-surface-3">
                    <div
                      className="bg-emerald-600"
                      style={{ width: `${(completedCount / plansTotal) * 100}%` }}
                    />
                    <div
                      className="bg-sky-600"
                      style={{ width: `${(inProgressCount / plansTotal) * 100}%` }}
                    />
                    <div
                      className="bg-rose-600"
                      style={{ width: `${(cancelledCount / plansTotal) * 100}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[10px] text-ink-faint">
                    {formatNumber(completedCount)} completed · {formatNumber(inProgressCount)} in progress ·{' '}
                    {formatNumber(cancelledCount)} cancelled
                  </p>
                </>
              ) : (
                <p className="rounded-md bg-surface-2 px-3 py-2 text-[10px] font-medium text-ink-muted">
                  No production plans started in this period.
                </p>
              )}

              <dl className="mt-4">
                <MetricRow label="Completed" value={formatNumber(completedCount)} tone="up" />
                <MetricRow label="In progress" value={formatNumber(inProgressCount)} />
                <MetricRow label="Cancelled" value={formatNumber(cancelledCount)} tone="down" />
                <MetricRow
                  label="Average yield"
                  value={
                    completedCount > 0 ? formatPercent(productionMetrics?.averageYield ?? 0) : '—'
                  }
                />
                <MetricRow
                  label="Average waste"
                  value={formatPercent(productionMetrics?.averageWaste ?? 0, 2)}
                />
                <MetricRow
                  label="Average lead time"
                  value={
                    completedCount > 0
                      ? `${formatNumber(productionMetrics?.averageLeadTime ?? 0)} hrs`
                      : '—'
                  }
                />
              </dl>
            </section>
          </div>

          <div className="border-t border-line px-4 py-2.5">
            <p className="text-[10px] leading-relaxed text-ink-faint">
              Yield compares finished output against the planned quantity on completed plans. Waste is
              rejected output against everything produced at the finishing stage. Approval time runs
              from creation or receipt to the decision.
            </p>
          </div>
        </div>
      )}

      {/* Activity details */}
      {viewingActivity && (
        <DetailsModal
          title={viewingActivity.description ?? viewingActivity.activityType}
          subtitle={`${viewingActivity.userName} · ${viewingActivity.module}`}
          status={{
            label: viewingActivity.activityType,
            className: activityBadge(viewingActivity.activityType),
          }}
          onClose={() => setViewingActivity(null)}
          sections={[
            {
              title: 'Event',
              fields: [
                { label: 'When', value: fmtDateTime(viewingActivity.timestamp) },
                { label: 'User', value: viewingActivity.userName },
                { label: 'Module', value: viewingActivity.module },
                { label: 'Action', value: viewingActivity.activityType },
                { label: 'Entity type', value: viewingActivity.entityType ?? '—' },
                {
                  label: 'Entity ID',
                  value: viewingActivity.entityId ? (
                    <span className="tabular-nums">{viewingActivity.entityId}</span>
                  ) : (
                    '—'
                  ),
                },
              ],
            },
            {
              title: 'Description',
              fields: [
                {
                  label: 'Details',
                  wide: true,
                  value: viewingActivity.description ?? '—',
                },
              ],
            },
          ]}
          footer={
            <button
              type="button"
              onClick={() => setViewingActivity(null)}
              className="h-8 px-4 rounded-lg bg-slate-700 text-[11px] font-bold text-white transition-colors hover:bg-slate-800"
            >
              Close
            </button>
          }
        />
      )}

      {/* Entity details */}
      {viewingEntity && (
        <DetailsModal
          title={`${entityLabel(viewingEntity.entityType)}`}
          subtitle={<span className="tabular-nums">{viewingEntity.entityId}</span>}
          status={{
            label: `${viewingEntity.totalEvents} events`,
            className: entityBadge(viewingEntity.entityType),
          }}
          onClose={() => setViewingEntity(null)}
          sections={[
            {
              title: 'Entity',
              fields: [
                { label: 'Type', value: entityLabel(viewingEntity.entityType) },
                {
                  label: 'Entity ID',
                  value: <span className="tabular-nums">{viewingEntity.entityId}</span>,
                },
                { label: 'Events', value: formatNumber(viewingEntity.totalEvents) },
                {
                  label: 'Latest',
                  value: latestEntry(viewingEntity)
                    ? fmtDateTime(latestEntry(viewingEntity)!.timestamp)
                    : '—',
                },
              ],
            },
            {
              title: 'Timeline',
              fields: [
                {
                  label: 'Events',
                  wide: true,
                  value: (
                    <div className="space-y-1.5">
                      {viewingEntity.timeline.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-start justify-between gap-3 border-b border-line pb-1.5 last:border-0"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-ink">{entry.action}</p>
                            <p className="text-[10px] text-ink-muted">by {entry.actor.fullName}</p>
                            {entry.reason && (
                              <p className="text-[10px] text-ink-faint">Reason: {entry.reason}</p>
                            )}
                          </div>
                          <span className="shrink-0 text-[10px] text-ink-faint">
                            {fmtDateTime(entry.timestamp)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ),
                },
              ],
            },
          ]}
          footer={
            <button
              type="button"
              onClick={() => setViewingEntity(null)}
              className="h-8 px-4 rounded-lg bg-slate-700 text-[11px] font-bold text-white transition-colors hover:bg-slate-800"
            >
              Close
            </button>
          }
        />
      )}

      {/* User details */}
      {viewingUser && (
        <DetailsModal
          title={viewingUser.userName}
          subtitle={`${formatNumber(viewingUser.actionsCount)} actions · ${formatNumber(
            viewingUser.activeDays.length
          )} active days`}
          status={{ label: 'Active', className: 'bg-emerald-600 text-white' }}
          onClose={() => setViewingUser(null)}
          sections={[
            {
              title: 'Summary',
              fields: [
                { label: 'Actions', value: formatNumber(viewingUser.actionsCount) },
                { label: 'Active days', value: formatNumber(viewingUser.activeDays.length) },
                { label: 'Last active', value: fmtDateTime(viewingUser.lastAction) },
                {
                  label: 'Top module',
                  value: viewingUser.modules[0]?.module ?? '—',
                },
              ],
            },
            {
              title: 'By action type',
              fields: [
                {
                  label: 'Breakdown',
                  wide: true,
                  value: (
                    <div className="flex flex-wrap gap-1.5">
                      {viewingUser.types.map((entry) => (
                        <span
                          key={entry.type}
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${activityBadge(
                            entry.type
                          )}`}
                        >
                          {entry.type} · {formatNumber(entry.count)}
                        </span>
                      ))}
                    </div>
                  ),
                },
              ],
            },
            {
              title: 'Recent activity',
              fields: [
                {
                  label: 'Latest actions',
                  wide: true,
                  value: (
                    <div className="space-y-1.5">
                      {viewingUser.recent.map((activity) => (
                        <div
                          key={activity.id}
                          className="flex items-start justify-between gap-3 border-b border-line pb-1.5 last:border-0"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-ink-2">
                              {activity.description ?? activity.activityType}
                            </p>
                            <p className="text-[10px] text-ink-faint">
                              {activity.activityType} · {activity.module}
                            </p>
                          </div>
                          <span className="shrink-0 text-[10px] text-ink-faint">
                            {fmtDateTime(activity.timestamp)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ),
                },
              ],
            },
          ]}
          footer={
            <button
              type="button"
              onClick={() => setViewingUser(null)}
              className="h-8 px-4 rounded-lg bg-slate-700 text-[11px] font-bold text-white transition-colors hover:bg-slate-800"
            >
              Close
            </button>
          }
        />
      )}
    </div>
  );
}
