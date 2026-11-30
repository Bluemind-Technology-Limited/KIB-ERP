import { useEffect, useState } from 'react';
import { axiosClient } from '../../../lib/axiosClient';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Modal } from '../../../components/ui/Modal';
import { ConfirmationModal } from '../../../components/ui/ConfirmationModal';
import { PageDescription } from '../../../components/ui/PageDescription';
import { Pagination } from '../../../components/ui/Pagination';
import { usePagination } from '../../../hooks/usePagination';
import { formatNumber } from '../../../lib/format';

interface Machine {
  id: string;
  name: string;
  code: string;
  serialNumber: string;
  categoryId: string;
  departmentId: string;
  locationId?: string;
  status: string;
  category: { id: string; name: string; code: string };
  department: { id: string; name: string; code: string };
  location?: { id: string; name: string; code: string };
  /** Newest target snapshot for this machine. */
  targets?: Array<{
    id: string;
    outputTarget: string | number;
    unit: string;
    wasteCapPct: string | number;
    accuracyTargetPct: string | number;
    effectiveFrom: string;
  }>;
  createdAt: string;
}

interface MasterData {
  id: string;
  name: string;
  code: string;
}

export default function Machines({ searchQuery = '' }: { searchQuery?: string } = { searchQuery: '' }) {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [categories, setCategories] = useState<MasterData[]>([]);
  const [departments, setDepartments] = useState<MasterData[]>([]);
  const [locations, setLocations] = useState<MasterData[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [loadingDropdowns, setLoadingDropdowns] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingMachine, setEditingMachine] = useState<Machine | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | string>('ALL');

  // Form state
  const [form, setForm] = useState({
    name: '',
    code: '',
    serialNumber: '',
    categoryId: '',
    departmentId: '',
    locationId: '',
    status: 'ACTIVE',
  });

  const loadDropdowns = async () => {
    setLoadingDropdowns(true);
    try {
      const [categoriesRes, departmentsRes, locationsRes] = await Promise.all([
        axiosClient.get('/machines/categories'),
        axiosClient.get('/machines/departments'),
        axiosClient.get('/machines/locations'),
      ]);
      setCategories(categoriesRes.data);
      setDepartments(departmentsRes.data);
      setLocations(locationsRes.data);
      setError('');
    } catch (err: any) {
      console.error('[Machines] Error loading dropdowns:', err);
      setError('Failed to load dropdowns. Is the backend running?');
    } finally {
      setLoadingDropdowns(false);
    }
  };

  const loadMachines = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/machines', {
        params: {
          search: searchQuery,
          take: 100,
        },
      });
      setMachines(res.data.machines);
      setError('');
    } catch (err: any) {
      console.error('[Machines] Error loading machines:', err);
      setError(err?.response?.data?.error || 'Failed to load machines. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDropdowns();
    loadMachines();
  }, [searchQuery]);

  const resetForm = () => {
    setForm({
      name: '',
      code: '',
      serialNumber: '',
      categoryId: '',
      departmentId: '',
      locationId: '',
      status: 'ACTIVE',
    });
    setEditingMachine(null);
  };

  const handleEditMachine = (machine: Machine) => {
    setForm({
      name: machine.name,
      code: machine.code,
      serialNumber: machine.serialNumber,
      categoryId: machine.categoryId,
      departmentId: machine.departmentId,
      locationId: machine.locationId || '',
      status: machine.status,
    });
    setEditingMachine(machine);
    setShowForm(true);
  };

  const handleSaveMachine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.code || !form.serialNumber || !form.categoryId || !form.departmentId) {
      setError('Name, code, serial number, category, and department are required');
      return;
    }

    setIsSaving(true);
    try {
      if (editingMachine) {
        // Update
        await axiosClient.patch(`/machines/${editingMachine.id}`, {
          name: form.name,
          categoryId: form.categoryId,
          departmentId: form.departmentId,
          locationId: form.locationId || undefined,
          status: form.status,
        });
      } else {
        // Create
        await axiosClient.post('/machines', {
          name: form.name,
          code: form.code,
          serialNumber: form.serialNumber,
          categoryId: form.categoryId,
          departmentId: form.departmentId,
          locationId: form.locationId || undefined,
          status: form.status,
        });
      }
      resetForm();
      setShowForm(false);
      setError('');
      loadMachines();
    } catch (err: any) {
      console.error('[Machines] Error saving machine:', err);
      setError(err?.response?.data?.error || 'Failed to save machine');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteMachine = async () => {
    if (!deleteConfirmation) return;
    setIsDeleting(true);
    try {
      await axiosClient.delete(`/machines/${deleteConfirmation.id}`);
      setDeleteConfirmation(null);
      loadMachines();
    } catch (err: any) {
      console.error('[Machines] Error deleting machine:', err);
      setError(err?.response?.data?.error || 'Failed to delete machine');
    } finally {
      setIsDeleting(false);
    }
  };

  const statusColors: Record<string, string> = {
    ACTIVE: 'bg-emerald-600 text-white',
    IDLE: 'bg-slate-600 text-white',
    UNDER_MAINTENANCE: 'bg-amber-600 text-white',
    OUT_OF_SERVICE: 'bg-rose-600 text-white',
  };

  const statuses = ['ACTIVE', 'IDLE', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE'];

  const filteredMachines = machines.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.serialNumber.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || m.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const { page, totalPages, total, pageItems, setPage } = usePagination(filteredMachines);

  return (
    <div className="w-full mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink">Machines & Assets</h2>
          <PageDescription>Master register of all machines, equipment, and assets.</PageDescription>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          disabled={loadingDropdowns}
          className="h-9 shrink-0 rounded-lg bg-[#EA4335] px-4 text-xs font-bold text-white transition-colors hover:brightness-95 disabled:opacity-50"
        >
          Add machine
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-600 px-4 py-3 text-xs font-semibold text-white">{error}</div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['ALL', ...statuses] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatusFilter(value)}
              className={`h-8 rounded-lg px-3 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                statusFilter === value
                  ? 'bg-[#EA4335] text-white'
                  : 'bg-surface-3 text-ink-muted hover:bg-surface-4 hover:text-ink-2'
              }`}
            >
              {value === 'ALL' ? 'All' : value.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
          {!loading &&
            `${formatNumber(filteredMachines.length)} machine${
              filteredMachines.length === 1 ? '' : 's'
            }`}
        </span>
      </div>

      {/* Add/Edit Machine Modal */}
      {showForm && (
        <Modal onClose={() => setShowForm(false)}>
          <form onSubmit={handleSaveMachine} className="bg-surface rounded-xl w-full max-w-lg p-5 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-ink">
                {editingMachine ? 'Edit machine' : 'Add machine'}
              </h3>
              <button type="button" onClick={() => setShowForm(false)} className="text-ink-faint hover:text-ink-muted">
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Name *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Bottling Line A"
                  className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Code *</label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="e.g., BL-001"
                    disabled={!!editingMachine}
                    className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335] disabled:bg-surface-2"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Serial Number *</label>
                  <input
                    type="text"
                    value={form.serialNumber}
                    onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                    placeholder="e.g., SN12345"
                    disabled={!!editingMachine}
                    className="h-9 w-full rounded-lg border border-line px-3 text-xs focus:outline-none focus:border-[#EA4335] disabled:bg-surface-2"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Category *</label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    disabled={!!editingMachine || loadingDropdowns}
                    className="h-9 w-full rounded-lg border border-line px-2 text-xs focus:outline-none focus:border-[#EA4335] disabled:bg-surface-2"
                    required
                  >
                    <option value="">Select category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Department *</label>
                  <select
                    value={form.departmentId}
                    onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                    disabled={!!editingMachine || loadingDropdowns}
                    className="h-9 w-full rounded-lg border border-line px-2 text-xs focus:outline-none focus:border-[#EA4335] disabled:bg-surface-2"
                    required
                  >
                    <option value="">Select department</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="h-9 w-full rounded-lg border border-line px-2 text-xs focus:outline-none focus:border-[#EA4335]"
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {status.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Location</label>
                  <select
                    value={form.locationId}
                    onChange={(e) => setForm({ ...form, locationId: e.target.value })}
                    disabled={loadingDropdowns}
                    className="h-9 w-full rounded-lg border border-line px-2 text-xs focus:outline-none focus:border-[#EA4335] disabled:bg-surface-2"
                  >
                    <option value="">Select location</option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="h-9 rounded-lg bg-slate-600 px-4 text-xs font-bold text-white transition-colors hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="h-9 rounded-lg bg-[#EA4335] px-4 text-xs font-bold text-white transition-colors hover:brightness-95 disabled:opacity-50"
              >
                {isSaving ? 'Saving…' : editingMachine ? 'Update machine' : 'Add machine'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Machines List */}
      {loading ? (
        <TableSkeleton cols={8} rows={6} hasAvatar={false} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          {filteredMachines.length === 0 ? (
            <EmptyState title="No machines found." hint="Adjust the filters or add a machine." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                      <th className="px-4 py-3 font-bold">Code</th>
                      <th className="px-4 py-3 font-bold">Machine</th>
                      <th className="px-4 py-3 font-bold">Category</th>
                      <th className="px-4 py-3 font-bold">Department</th>
                      <th className="px-4 py-3 font-bold">Location</th>
                      <th className="px-4 py-3 font-bold">Target</th>
                      <th className="px-4 py-3 font-bold">Status</th>
                      <th className="px-4 py-3 text-right font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((machine) => {
                      const target = machine.targets?.[0];
                      return (
                        <tr
                          key={machine.id}
                          className="border-b border-line last:border-0 hover:bg-surface-2/50"
                        >
                          <td className="whitespace-nowrap px-4 py-3">
                            <span className="font-mono text-[11px] font-bold text-ink">
                              {machine.code}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-[13px] font-bold text-ink">{machine.name}</p>
                            <p className="mt-0.5 text-[10px] text-ink-faint">
                              SN {machine.serialNumber}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-ink-2">
                            {machine.category?.name ?? '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-ink-2">
                            {machine.department?.name ?? '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-ink-2">
                            {machine.location?.name ?? '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {target ? (
                              <>
                                <p className="text-xs font-bold text-ink">
                                  {formatNumber(target.outputTarget)} {target.unit}
                                </p>
                                <p className="mt-0.5 text-[10px] text-ink-faint">
                                  waste ≤ {formatNumber(target.wasteCapPct, 2)}% · accuracy ≥{' '}
                                  {formatNumber(target.accuracyTargetPct, 1)}%
                                </p>
                              </>
                            ) : (
                              <span className="text-xs text-ink-faint">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex min-h-[26px] items-center whitespace-nowrap rounded-full px-3 text-[10px] font-bold uppercase tracking-wider ${
                                statusColors[machine.status] ?? 'bg-slate-600 text-white'
                              }`}
                            >
                              {machine.status.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleEditMachine(machine)}
                                className="rounded-md bg-slate-700 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-slate-800"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteConfirmation({ id: machine.id, name: machine.name })
                                }
                                className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-rose-700"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={page}
                totalPages={totalPages}
                total={total}
                onChange={setPage}
              />
            </>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmation && (
        <ConfirmationModal
          type="delete"
          title="Delete Machine"
          description={`Machine " ${deleteConfirmation.name}" will be deleted. This action cannot be undone.`}
          onConfirm={handleDeleteMachine}
          onCancel={() => setDeleteConfirmation(null)}
          isLoading={isDeleting}
        />
      )}
    </div>
  );
}
