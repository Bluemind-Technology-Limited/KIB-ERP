import { useAuthStore } from '../stores/useAuthStore';
import type { ModulePermission } from '../types';

export type PermissionAction = keyof ModulePermission;

/**
 * Permission helpers backed by the effective permissions the backend returns
 * from GET /auth/me (role views + module action matrix). Roles themselves are
 * editable in Administration → Manage Roles.
 */
export function usePermissions() {
  const permissions = useAuthStore((state) => state.permissions);

  return {
    views: permissions?.views ?? [],
    canView: (viewId: string) => permissions?.views?.includes(viewId) ?? false,
    can: (module: string, action: PermissionAction) =>
      Boolean(permissions?.modules?.[module]?.[action]),
  };
}

/** Non-hook read for event handlers / utility code. */
export function currentPermissions() {
  const permissions = useAuthStore.getState().permissions;
  return {
    views: permissions?.views ?? [],
    can: (module: string, action: PermissionAction) =>
      Boolean(permissions?.modules?.[module]?.[action]),
  };
}
