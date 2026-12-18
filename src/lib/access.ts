import type { UserRole } from '../types';
import { useAuthStore } from '../stores/useAuthStore';

/**
 * Page/tab access control shared by the sidebar, routing and in-page tabs.
 *
 * Page access comes from the role's dynamic permissions (`permissions.views`
 * from GET /auth/me — edited in Administration → Manage Roles). Tabs are
 * visible to everyone who can open the page *unless* the tab is listed below,
 * in which case only the listed role keys may see it. Built-in role keys keep
 * their established tab restrictions; custom roles see every tab on pages they
 * can open.
 */
const restrictedTabs: Record<string, Record<string, string[]>> = {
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

/** True when the user's role may open the page at all. */
export function canOpenPage(role: UserRole | undefined, pageId: string): boolean {
  if (!role) return false;
  const views = useAuthStore.getState().permissions?.views ?? [];
  return views.includes(pageId);
}

/** True when the role may both open the page and see the given tab. */
export function canSeeTab(role: UserRole | undefined, pageId: string, tabId: string): boolean {
  if (!canOpenPage(role, pageId)) return false;
  const allowed = restrictedTabs[pageId]?.[tabId];
  return allowed ? allowed.includes(role as string) : true;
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
