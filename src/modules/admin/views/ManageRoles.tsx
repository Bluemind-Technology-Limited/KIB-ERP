import { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { axiosClient } from '../../../lib/axiosClient';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { FormModal } from '../../../components/ui/FormModal';
import { ConfirmationModal } from '../../../components/ui/ConfirmationModal';
import { PageDescription } from '../../../components/ui/PageDescription';
import { Pagination } from '../../../components/ui/Pagination';
import { usePagination } from '../../../hooks/usePagination';
import { usePermissions } from '../../../lib/permissions';
import type { ModulePermission } from '../../../types';

interface RoleRow {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  userCount: number;
  views: string[];
  permissions: Record<string, ModulePermission>;
}

interface Catalog {
  actions: string[];
  modules: Array<{ key: string; label: string }>;
  viewModules: Array<{
    id: string;
    label: string;
    views: Array<{ id: string; label: string }>;
  }>;
}

interface RoleForm {
  id: string | null;
  name: string;
  description: string;
  views: string[];
  permissions: Record<string, ModulePermission>;
}

const slugifyKey = (value: string) =>
  value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);

const EMPTY_PERMISSION: ModulePermission = {
  canCreate: false,
  canRead: false,
  canUpdate: false,
  canDelete: false,
  canApprove: false,
};

const ACTION_FIELDS: Array<{ field: keyof ModulePermission; label: string }> = [
  { field: 'canCreate', label: 'Create' },
  { field: 'canRead', label: 'Read' },
  { field: 'canUpdate', label: 'Update' },
  { field: 'canDelete', label: 'Delete' },
  { field: 'canApprove', label: 'Approve' },
];

function emptyForm(catalog: Catalog | null): RoleForm {
  const permissions: Record<string, ModulePermission> = {};
  for (const m of catalog?.modules ?? []) permissions[m.key] = { ...EMPTY_PERMISSION };
  return { id: null, name: '', description: '', views: [], permissions };
}

export default function ManageRoles({ searchQuery = '' }: { searchQuery?: string }) {
  const { can } = usePermissions();
  const canCreate = can('admin', 'canCreate');
  const canUpdate = can('admin', 'canUpdate');
  const canDelete = can('admin', 'canDelete');

  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<RoleForm>(emptyForm(null));
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<RoleRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get<{ roles: RoleRow[]; catalog: Catalog }>('/roles');
      setRoles(res.data.roles ?? []);
      setCatalog(res.data.catalog ?? null);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load roles');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const term = searchQuery.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      roles.filter(
        (r) =>
          !term ||
          r.name.toLowerCase().includes(term) ||
          r.key.toLowerCase().includes(term) ||
          (r.description ?? '').toLowerCase().includes(term)
      ),
    [roles, term]
  );

  const { page, totalPages, total, pageItems, setPage } = usePagination(filtered);

  const openNew = () => {
    setForm(emptyForm(catalog));
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (role: RoleRow) => {
    const permissions: Record<string, ModulePermission> = {};
    for (const m of catalog?.modules ?? []) {
      permissions[m.key] = { ...EMPTY_PERMISSION, ...(role.permissions?.[m.key] ?? {}) };
    }
    setForm({
      id: role.id,
      name: role.name,
      description: role.description ?? '',
      views: [...role.views],
      permissions,
    });
    setFormError('');
    setShowForm(true);
  };

  const toggleView = (viewId: string) => {
    setForm((prev) => ({
      ...prev,
      views: prev.views.includes(viewId)
        ? prev.views.filter((v) => v !== viewId)
        : [...prev.views, viewId],
    }));
  };

  const toggleViewGroup = (groupViewIds: string[], next: boolean) => {
    setForm((prev) => {
      const set = new Set(prev.views);
      for (const id of groupViewIds) {
        if (next) set.add(id);
        else set.delete(id);
      }
      return { ...prev, views: [...set] };
    });
  };

  const toggleAction = (moduleKey: string, field: keyof ModulePermission) => {
    setForm((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [moduleKey]: {
          ...(prev.permissions[moduleKey] ?? EMPTY_PERMISSION),
          [field]: !(prev.permissions[moduleKey]?.[field] ?? false),
        },
      },
    }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('Role name is required');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        views: form.views,
        permissions: form.permissions,
      };
      if (form.id) {
        await axiosClient.patch(`/roles/${form.id}`, payload, {
          toast: { success: 'Role updated' },
        });
      } else {
        await axiosClient.post('/roles', payload, {
          toast: { success: 'Role created' },
        });
      }
      setShowForm(false);
      await load();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || 'Failed to save the role');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    try {
      await axiosClient.delete(`/roles/${deleting.id}`, {
        toast: { success: 'Role deleted' },
      });
      setDeleting(null);
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to delete role');
      setDeleting(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const viewCountLabel = (role: RoleRow) => `${role.views.length} page${role.views.length === 1 ? '' : 's'}`;

  return (
    <div className="w-full mx-auto space-y-6">
      {/* 1. Action Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink">Manage Roles</h2>
          <PageDescription>
            Create roles and control the pages they see and the actions they can take.
          </PageDescription>
        </div>
        {canCreate && (
          <button type="button" onClick={openNew} className="btn-3d h-9 px-4">
            <span className="flex items-center justify-center gap-1.5 text-xs font-semibold text-white">
              <Plus className="h-3.5 w-3.5" /> New Role
            </span>
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* 2. Roles table */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {loading ? (
          <TableSkeleton cols={6} rows={6} />
        ) : filtered.length === 0 ? (
          <EmptyState title="No roles found." hint="Create a role to get started." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3 font-bold">Role</th>
                  <th className="px-4 py-3 font-bold">Description</th>
                  <th className="px-4 py-3 font-bold">Pages</th>
                  <th className="px-4 py-3 font-bold">Users</th>
                  <th className="px-4 py-3 font-bold">Type</th>
                  <th className="px-4 py-3 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((role) => (
                  <tr
                    key={role.id}
                    onClick={() => canUpdate && role.key !== 'SUPER_ADMIN' && openEdit(role)}
                    className={`border-b border-line transition-colors last:border-0 hover:bg-surface-2/50 ${
                      canUpdate && role.key !== 'SUPER_ADMIN' ? 'cursor-pointer' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <p className="text-[13px] font-bold leading-tight text-ink">{role.name}</p>
                      <p className="mt-0.5 text-[10px] text-ink-faint">{role.key}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="max-w-[280px] truncate text-[11px] text-ink-muted" title={role.description ?? ''}>
                        {role.description || '—'}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold text-ink-2">
                      {viewCountLabel(role)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[11px] text-ink-muted">
                      {role.userCount}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block min-w-[70px] rounded-full px-2.5 py-0.5 text-center text-[10px] font-bold uppercase tracking-wider ${role.isSystem ? 'bg-slate-600 text-white' : 'bg-indigo-600 text-white'}`}>
                        {role.isSystem ? 'Built-in' : 'Custom'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {role.key === 'SUPER_ADMIN' ? (
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">
                            Protected
                          </span>
                        ) : (
                          <>
                            {canUpdate && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEdit(role);
                                }}
                                className="rounded-md bg-slate-600 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-slate-700"
                              >
                                Edit
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleting(role);
                                }}
                                className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-rose-700"
                              >
                                Delete
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
          </div>
        )}
      </div>

      {/* 3. Create / edit role form */}
      {showForm && (
        <FormModal
          title={form.id ? 'Edit Role' : 'New Role'}
          subtitle={form.id ? 'The role key updates automatically with the name' : 'Choose a name, the pages it can open and the actions it can take'}
          onClose={() => setShowForm(false)}
          onSubmit={submit}
          submitLabel={form.id ? 'Save Changes' : 'Create Role'}
          isSubmitting={saving}
          size="2xl"
          error={formError}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Role name *</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. QA Inspector"
                className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                Role key (from name)
              </label>
              <input
                value={form.name ? slugifyKey(form.name) : ''}
                readOnly
                placeholder="Auto from name"
                className="h-9 w-full rounded-lg border border-line bg-surface-3 px-3 text-xs text-ink-muted focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Description</label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="What this role is for"
                className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
              />
            </div>
          </div>

          {/* Module actions */}
          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Module actions</p>
            <div className="overflow-hidden rounded-lg border border-line">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line bg-surface-2/40 text-[10px] uppercase tracking-wider text-ink-muted">
                    <th className="px-3 py-2 font-bold">Module</th>
                    {ACTION_FIELDS.map((a) => (
                      <th key={a.field} className="px-2 py-2 text-center font-bold">
                        {a.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(catalog?.modules ?? []).map((mod) => (
                    <tr key={mod.key} className="border-b border-line last:border-0">
                      <td className="px-3 py-2 text-[11px] font-semibold text-ink-2">{mod.label}</td>
                      {ACTION_FIELDS.map((a) => (
                        <td key={a.field} className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(form.permissions[mod.key]?.[a.field])}
                            onChange={() => toggleAction(mod.key, a.field)}
                            className="h-3.5 w-3.5 accent-[#EA4335]"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {/* Pages & options */}
          <div className="space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
              Pages &amp; options
            </p>
            <div className="space-y-2.5">
              {(catalog?.viewModules ?? []).map((group) => {
                const ids = group.views.map((v) => v.id);
                const allSelected = ids.length > 0 && ids.every((id) => form.views.includes(id));
                return (
                  <div key={group.id} className="rounded-lg border border-line p-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[11px] font-bold text-ink">{group.label}</p>
                      <label className="flex cursor-pointer items-center gap-1.5 text-[10px] font-semibold text-ink-muted">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={(e) => toggleViewGroup(ids, e.target.checked)}
                          className="h-3.5 w-3.5 accent-[#EA4335]"
                        />
                        All
                      </label>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
                      {group.views.map((view) => (
                        <label
                          key={view.id}
                          className="flex cursor-pointer items-center gap-2 text-[11px] text-ink-2"
                        >
                          <input
                            type="checkbox"
                            checked={form.views.includes(view.id)}
                            onChange={() => toggleView(view.id)}
                            className="h-3.5 w-3.5 accent-[#EA4335]"
                          />
                          <span className="truncate">{view.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </FormModal>
      )}

      {deleting && (
        <ConfirmationModal
          type="delete"
          title="Delete Role"
          description={`Delete the role "${deleting.name}"?`}
          confirmText="Delete"
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
          isLoading={isDeleting}
        />
      )}
    </div>
  );
}