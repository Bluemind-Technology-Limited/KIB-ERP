import type { UserRole } from '../types';
import { rolePermissions } from '../components/routing/RoleGuard';
import { useAuthStore } from '../stores/useAuthStore';

/**
 * Page/tab access control shared by the sidebar, routing and in-page tabs.
 *
 * Page access lives in `rolePermissions` on the RoleGuard (one flat list per
 * role). Tabs are visible to everyone who can open the page *unless* the tab
 * is listed below, in which case only the listed roles may see it.
 *
 * Keeping the tab overrides in one place means a new tab is visible by
 * default, and sensitive tabs (money, approvals) must be opted into
 * explicitly rather than silently leaking to a whole department.
 */
const restrictedTabs: Record<string, Record<string, UserRole[]>> = {
  'cost-management': {
    // Approving cost changes is a finance duty; the dashboard stays open to
    // everyone with cost access so they can see their own figures.
    approvals: ['SUPER_ADMIN', 'EXECUTIVE_ADMIN'],
    // The change log exposes unit costs and money movement.
    history: [
      'SUPER_ADMIN',
      'EXECUTIVE_ADMIN',
      'PROCUREMENT_OFFICER',
      'PRODUCTION_MANAGER',
      'STORE_OFFICER',
    ],
  },
  reports: {
    // Inventory valuation exposes unit costs; shop-floor roles only get
    // production efficiency.
    valuation: ['SUPER_ADMIN', 'EXECUTIVE_ADMIN', 'PRODUCTION_MANAGER'],
  },
  'reports-inspections': {
    // Quantity adjustments are a QA governance concern.
    adjustments: ['SUPER_ADMIN', 'EXECUTIVE_ADMIN', 'HEAD_OF_QC'],
    checks: ['SUPER_ADMIN', 'EXECUTIVE_ADMIN', 'HEAD_OF_QC'],
  },
  'reports-audit': {
    activity: ['SUPER_ADMIN', 'EXECUTIVE_ADMIN', 'PRODUCTION_MANAGER'],
    flow: ['SUPER_ADMIN', 'EXECUTIVE_ADMIN', 'PRODUCTION_MANAGER'],
  },
  'admin-audit': {
    activity: ['SUPER_ADMIN', 'EXECUTIVE_ADMIN'],
    entities: ['SUPER_ADMIN', 'EXECUTIVE_ADMIN'],
    users: ['SUPER_ADMIN', 'EXECUTIVE_ADMIN'],
    metrics: ['SUPER_ADMIN', 'EXECUTIVE_ADMIN'],
  },
};

/** True when the role may open the page at all. */
export function canOpenPage(role: UserRole | undefined, pageId: string): boolean {
  if (!role) return false;
  return rolePermissions[role]?.includes(pageId) ?? false;
}

/** True when the role may both open the page and see the given tab. */
export function canSeeTab(role: UserRole | undefined, pageId: string, tabId: string): boolean {
  if (!canOpenPage(role, pageId)) return false;
  const allowed = restrictedTabs[pageId]?.[tabId];
  return allowed ? allowed.includes(role as UserRole) : true;
}

/**
 * Hook variant for in-page tabs. Returns the visible tab ids (in the order
 * passed in) plus a `canSee` predicate so a page can both hide tabs and fall
 * back to the first permitted one.
 */
export function useTabAccess(pageId: string, tabIds: readonly string[]) {
  const role = useAuthStore((state) => state.user?.role);
  const visible = tabIds.filter((tab) => canSeeTab(role, pageId, tab));
  return {
    visibleTabs: visible,
    canSee: (tab: string) => visible.includes(tab),
  };
}
