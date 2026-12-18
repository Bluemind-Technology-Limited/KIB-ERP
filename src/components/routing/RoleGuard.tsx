import { ShieldAlert } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';

/**
 * Page access guard.
 *
 * Which pages a role may open is no longer hardcoded — it comes from the
 * backend's effective permissions (GET /auth/me → permissions.views), which an
 * admin edits in Administration → Manage Roles.
 */
interface RoleGuardProps {
  userRole?: string;
  viewId: string;
  children: React.ReactNode;
}

export function RoleGuard({ userRole, viewId, children }: RoleGuardProps) {
  const permissions = useAuthStore((state) => state.permissions);
  const hasAccess = permissions?.views?.includes(viewId) ?? false;

  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center max-w-md mx-auto space-y-4">
        <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-400 dark:bg-rose-500/10">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-ink">Access Denied (403)</h3>
        <p className="text-xs text-ink-faint leading-relaxed">
          Your assigned workspace role (<span className="tabular-nums text-ink-faint font-semibold">{userRole ?? '—'}</span>) does not possess permission privileges required to access the <span className="font-semibold text-ink">{viewId.replace('-', ' ')}</span> interface.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
