import type { UserRole } from '../../types';
import { ShieldAlert } from 'lucide-react';

// Role → permitted tabs. Matches the backend `UserRole` enum (separation of duties).
export const rolePermissions: Record<UserRole, string[]> = {
  SUPER_ADMIN: [
    'executive',
    'admin-users',
    'md-warehouses',
    'md-materials',
    'md-products',
    'md-suppliers',
    'proc-requisitions',
    'proc-actions',
    'proc-procurements',
    'proc-consignments',
    'inv-stock',
    'inv-daily-prod',
    'inv-grn',
    'inv-finished',
    'prod-boms',
    'prod-orders',
    'prod-daily-records',
    'prod-wip',
    'prod-trace',
    'prod-supervisor',
    'prod-issue',
    'prod-grinding',
    'prod-finishing',
    'machines',
    'qa-inspections',
    'qa-weight-check',
    'qa-quantity-approvals',
    'alerts-notifications',
    'admin-audit',
    'reports',
    'reports-inspections',
    'reports-audit',
  ],
  EXECUTIVE_ADMIN: [
    'executive',
    'md-warehouses',
    'md-materials',
    'md-products',
    'md-suppliers',
    'proc-requisitions',
    'proc-actions',
    'proc-procurements',
    'proc-consignments',
    'inv-stock',
    'inv-daily-prod',
    'inv-grn',
    'inv-finished',
    'prod-boms',
    'prod-orders',
    'prod-daily-records',
    'prod-wip',
    'prod-trace',
    'prod-supervisor',
    'prod-issue',
    'prod-grinding',
    'prod-finishing',
    'machines',
    'qa-inspections',
    'qa-weight-check',
    'alerts-notifications',
    'admin-audit',
    'reports',
    'reports-inspections',
    'reports-audit',
  ],
  STORE_OFFICER: [
    'md-warehouses',
    'md-materials',
    'md-products',
    'md-suppliers',
    'proc-requisitions',
    'proc-consignments',
    'inv-stock',
    'inv-grn',
    'inv-finished',
    'prod-issue',
    'prod-daily-records',
    'prod-wip',
    'machines',
  ],
  PRODUCTION_MANAGER: [
    'md-warehouses',
    'md-materials',
    'md-products',
    'md-suppliers',
    'proc-requisitions',
    'proc-actions',
    'inv-stock',
    'inv-grn',
    'inv-finished',
    'prod-boms',
    'prod-orders',
    'prod-daily-records',
    'prod-wip',
    'inv-daily-prod',
    'prod-trace',
    'prod-issue',
    'prod-grinding',
    'prod-finishing',
    'machines',
    'qa-inspections',
    'qa-weight-check',
    'alerts-notifications',
    'reports',
    'reports-audit',
  ],
  PROCUREMENT_OFFICER: [
    'md-warehouses',
    'md-materials',
    'md-products',
    'md-suppliers',
    'proc-requisitions',
    'proc-actions',
    'proc-procurements',
    'proc-consignments',
    'inv-stock',
    'inv-grn',
    'machines',
    'alerts-notifications',
  ],
  QC: [
    'md-warehouses',
    'md-materials',
    'md-products',
    'md-suppliers',
    'inv-stock',
    'inv-grn',
    'inv-finished',
    'machines',
    'qa-inspections',
    'qa-weight-check',
    'prod-trace',
    'alerts-notifications',
  ],
  HEAD_OF_QC: [
    'md-warehouses',
    'md-materials',
    'md-products',
    'md-suppliers',
    'inv-stock',
    'inv-grn',
    'inv-finished',
    'machines',
    'qa-inspections',
    'qa-weight-check',
    'qa-quantity-approvals',
    'reports-inspections',
    'prod-trace',
    'alerts-notifications',
  ],
  PRODUCTION_SUPERVISOR: [
    'md-warehouses',
    'md-materials',
    'md-products',
    'prod-supervisor',
    'prod-orders',
    'prod-daily-records',
    'prod-wip',
    'prod-trace',
    'prod-finishing',
    'machines',
    'alerts-notifications',
  ],
  GRINDING_SUPERVISOR: [
    'md-materials',
    'md-products',
    'inv-stock',
    'prod-orders',
    'prod-daily-records',
    'prod-wip',
    'prod-trace',
    'prod-grinding',
    'machines',
    'alerts-notifications',
  ],
  OPERATOR: [
    'machines',
    'alerts-notifications',
  ],
  TECHNICIAN: [
    'machines',
    'alerts-notifications',
    'reports',
  ],
};

interface RoleGuardProps {
  userRole: UserRole;
  viewId: string;
  children: React.ReactNode;
}

export function RoleGuard({ userRole, viewId, children }: RoleGuardProps) {
  const hasAccess = rolePermissions[userRole]?.includes(viewId);

  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center max-w-md mx-auto space-y-4">
        <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-400 dark:bg-rose-500/10">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-ink">Access Denied (403)</h3>
        <p className="text-xs text-ink-faint leading-relaxed">
          Your assigned workspace role (<span className="tabular-nums text-ink-faint font-semibold">{userRole}</span>) does not possess permission privileges required to access the <span className="font-semibold text-ink">{viewId.replace('-', ' ')}</span> interface.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
