import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { ProvisionUserModal, EditUserModal, type RoleOption } from '../components/UserFormModal';
import { axiosClient } from '../../../lib/axiosClient';
import { TableSkeleton, HeaderSkeleton } from '../../../components/ui/Skeleton';
import { ConfirmationModal } from '../../../components/ui/ConfirmationModal';
import { DetailsModal, ViewButton, detailDate, detailValue } from '../../../components/ui/DetailsModal';
import { PageDescription } from '../../../components/ui/PageDescription';
import { Pagination } from '../../../components/ui/Pagination';
import { usePagination } from '../../../hooks/usePagination';

interface ManageUsersProps {
  searchQuery?: string;
}

interface ApiUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export default function ManageUsers({ searchQuery = '' }: ManageUsersProps) {
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [roleOptions, setRoleOptions] = useState<RoleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [provisioning, setProvisioning] = useState(false);
  const [lastTempPass, setLastTempPass] = useState('');
  const [welcomeEmailSent, setWelcomeEmailSent] = useState<boolean | null>(null);
  const [newUser, setNewUser] = useState({ firstName: '', lastName: '', email: '', role: 'STORE_OFFICER', tempPass: '' });
  const [editingUser, setEditingUser] = useState<ApiUser | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({ firstName: '', lastName: '', role: '' });
  const [isSaving, setIsSaving] = useState(false);
  const [deletingUser, setDeletingUser] = useState<ApiUser | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewing, setViewing] = useState<ApiUser | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        axiosClient.get<{ users: ApiUser[] }>('/auth/users'),
        axiosClient.get<{ roles: Array<{ key: string; name: string }> }>('/roles'),
      ]);
      setUsers(usersRes.data.users);
      setRoleOptions(
        (rolesRes.data.roles ?? []).map((r) => ({ value: r.key, label: r.name }))
      );
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load users. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredUsers = users.filter((u) =>
    u.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const { page, totalPages, total, pageItems, setPage } = usePagination(filteredUsers);

  const handleOpenModal = () => {
    const defaultRole = roleOptions.find((r) => r.value === 'STORE_OFFICER')?.value ?? roleOptions[0]?.value ?? '';
    setNewUser({ firstName: '', lastName: '', email: '', role: defaultRole, tempPass: '' });
    setLastTempPass('');
    setWelcomeEmailSent(null);
    setError('');
    setIsModalOpen(true);
  };

  const handleCopyPassword = () => {
    navigator.clipboard.writeText(lastTempPass);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 1500);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.firstName || !newUser.lastName || !newUser.email) return;
    setProvisioning(true);
    try {
      const res = await axiosClient.post<{ user: ApiUser; tempPass: string; welcomeEmailSent?: boolean }>('/auth/users', {
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        email: newUser.email,
        role: newUser.role,
      });
      setUsers((prev) => [res.data.user, ...prev]);
      setLastTempPass(res.data.tempPass);
      setWelcomeEmailSent(res.data.welcomeEmailSent ?? null);
      setNewUser({ ...newUser, tempPass: res.data.tempPass });
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to provision user');
    } finally {
      setProvisioning(false);
    }
  };

  const handleEditClick = (user: ApiUser) => {
    setEditingUser(user);
    setEditForm({
      firstName: user.fullName.split(' ')[0] || '',
      lastName: user.fullName.split(' ').slice(1).join(' ') || '',
      role: user.role,
    });
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !editForm.firstName || !editForm.lastName) return;
    setIsSaving(true);
    try {
      const res = await axiosClient.put<{ user: ApiUser }>(`/auth/users/${editingUser.id}`, {
        firstName: editForm.firstName,
        lastName: editForm.lastName,
        role: editForm.role,
      });
      setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? res.data.user : u)));
      setIsEditModalOpen(false);
      setEditingUser(null);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to update user');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteClick = (user: ApiUser) => {
    setDeletingUser(user);
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    setIsDeleting(true);
    try {
      await axiosClient.delete(`/auth/users/${deletingUser.id}`);
      setUsers((prev) => prev.filter((u) => u.id !== deletingUser.id));
      setDeletingUser(null);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to delete user');
      setDeletingUser(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 text-ink">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-ink">User Accounts Management</h2>
          <PageDescription>Provision new dashboard accounts, manage role policies and view generated credentials.</PageDescription>
        </div>
        <button
          onClick={handleOpenModal}
          className="btn-3d h-9 px-4 text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
        >
          <Plus className="w-4 h-4 text-white" />
          <span>Provision User</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">{error}</div>
      )}

      <div className="bg-surface border border-line rounded-lg p-5">
        <h3 className="text-sm font-bold text-ink-2 mb-4">
          Dashboard Operators Directory
        </h3>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="space-y-6">
              <HeaderSkeleton />
              <TableSkeleton cols={5} rows={6} hasAvatar={false} />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-12 text-center text-xs text-ink-faint">No users found.</div>
          ) : (
            <>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface-3 border-b border-line text-ink-2">
                  <th className="py-3.5 px-4 font-semibold">Full Name</th>
                  <th className="py-3.5 px-3 font-semibold">Email Address</th>
                  <th className="py-3.5 px-3 font-semibold">System Access Role</th>
                  <th className="py-3.5 px-3 font-semibold">Status</th>
                  <th className="py-3.5 px-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pageItems.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-2/50 transition-colors">
                    <td className="py-4 px-4 font-semibold text-ink-2">
                      <div className="max-w-[180px] truncate" title={u.fullName}>{u.fullName}</div>
                    </td>
                    <td className="py-4 px-3 text-ink-muted font-medium">
                      <div className="max-w-[180px] truncate" title={u.email}>{u.email}</div>
                    </td>
                    <td className="py-4 px-3">
                      <span className="rounded-full inline-flex items-center justify-center min-w-[78px] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider bg-slate-600 text-white">
                        {u.role.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-4 px-3">
                      <span className={`rounded-full inline-flex items-center justify-center min-w-[78px] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${u.isActive ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}>
                        {u.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <ViewButton onClick={() => setViewing(u)} />
                        <button
                          onClick={() => handleEditClick(u)}
                          className="rounded-md bg-sky-600 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-sky-700"
                          title="Edit user"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteClick(u)}
                          className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-rose-700"
                          title="Delete user"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
            </>
          )}
        </div>
      </div>

      {/* Form Modal */}
      <ProvisionUserModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleAdd}
        isSubmitting={provisioning}
        newUser={newUser}
        setNewUser={(u) => setNewUser((prev) => ({ ...prev, ...u }))}
        roleOptions={roleOptions}
        lastTempPass={lastTempPass}
        welcomeEmailSent={welcomeEmailSent}
        provisionedEmail={newUser.email}
        copiedText={copiedText}
        onCopyPassword={handleCopyPassword}
        error={error}
      />

      {/* Edit User Modal */}
      {editingUser && (
        <EditUserModal
          open={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onSubmit={handleSaveEdit}
          isSubmitting={isSaving}
          email={editingUser.email}
          editForm={editForm}
          setEditForm={setEditForm}
          roleOptions={roleOptions}
          error={error}
        />
      )}

      {/* Details Modal */}
      {viewing && (
        <DetailsModal
          title={viewing.fullName}
          subtitle={viewing.email}
          status={{
            label: viewing.isActive ? 'ACTIVE' : 'INACTIVE',
            className: viewing.isActive
              ? 'bg-emerald-600 text-white'
              : 'bg-rose-600 text-white',
          }}
          onClose={() => setViewing(null)}
          sections={[
            {
              title: 'Account',
              fields: [
                { label: 'Full name', value: detailValue(viewing.fullName) },
                { label: 'Username', value: detailValue(viewing.username) },
                { label: 'Email address', value: detailValue(viewing.email), wide: true },
              ],
            },
            {
              title: 'Access',
              fields: [
                {
                  label: 'System access role',
                  value: viewing.role.replace(/_/g, ' '),
                },
                { label: 'Authentication', value: 'Supabase Auth' },
                { label: 'Status', value: viewing.isActive ? 'Active' : 'Inactive' },
                { label: 'User ID', value: <span className="tabular-nums text-[10px]">{detailValue(viewing.id)}</span>, wide: true },
              ],
            },
            {
              title: 'Timeline',
              fields: [{ label: 'Account created', value: detailDate(viewing.createdAt, true), wide: true }],
            },
          ]}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingUser && (
        <ConfirmationModal
          type="delete"
          isOpen={!!deletingUser}
          title="Delete User"
          message={`Are you sure you want to delete ${deletingUser.fullName}? This action cannot be undone.`}
          confirmText="Delete"
          cancelText="Cancel"
          isLoading={isDeleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeletingUser(null)}
          isDangerous
        />
      )}
    </div>
  );
}
