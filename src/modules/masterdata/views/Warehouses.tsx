import { Fragment, useEffect, useState } from 'react';
import { axiosClient } from '../../../lib/axiosClient';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { WarehouseStockModal } from '../components/WarehouseStockModal';
import { WarehouseFormModal } from '../components/WarehouseFormModal';
import { DeleteConfirmationModal } from '../../../components/ui/DeleteConfirmationModal';
import { ConfirmationModal } from '../../../components/ui/ConfirmationModal';
import { DetailsModal, ViewButton, detailValue } from '../../../components/ui/DetailsModal';
import { PageDescription } from '../../../components/ui/PageDescription';
import { Pagination } from '../../../components/ui/Pagination';
import { usePagination } from '../../../hooks/usePagination';
import { formatQty } from '../../../lib/format';

interface Bin {
  id: string;
  name: string;
  code: string;
  status: string;
}
interface Zone {
  id: string;
  name: string;
  code: string;
  status: string;
  bins: Bin[];
}
interface Warehouse {
  id: string;
  name: string;
  code: string;
  address?: string | null;
  identifier?: 'MATERIAL' | 'FINISHED';
  status: string;
  zones: Zone[];
}

/** Derived stock row for one material/batch/bin inside a warehouse. */
interface WarehouseStockRow {
  materialId: string;
  materialName: string;
  sku: string;
  unitOfMeasure: string;
  batchLotId: string | null;
  batchNumber: string | null;
  expiryDate: string | null;
  binId: string | null;
  quantity: number;
}

const statusBadge: Record<string, string> = {
  ACTIVE: 'bg-emerald-600 text-white',
  INACTIVE: 'bg-slate-600 text-white',
};

export default function Warehouses({ searchQuery = '' }: { searchQuery?: string }) {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  /** Only one warehouse row is open at a time. */
  const [expandedWarehouseId, setExpandedWarehouseId] = useState<string | null>(null);
  /** Only one zone (bin list) is open at a time. */
  const [expandedZoneId, setExpandedZoneId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [addingZoneTo, setAddingZoneTo] = useState<string | null>(null);
  const [addingBinTo, setAddingBinTo] = useState<string | null>(null);
  const [newWarehouse, setNewWarehouse] = useState<{
    name: string;
    code: string;
    address: string;
    identifier: 'MATERIAL' | 'FINISHED';
  }>({ name: '', code: '', address: '', identifier: 'MATERIAL' });
  /** Warehouse being edited (its Holds value is what usually changes). */
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null);
  const [editWarehouseForm, setEditWarehouseForm] = useState<{
    name: string;
    code: string;
    address: string;
    identifier: 'MATERIAL' | 'FINISHED';
  }>({ name: '', code: '', address: '', identifier: 'MATERIAL' });
  const [newZone, setNewZone] = useState({ warehouseId: '', name: '', code: '' });
  const [newBin, setNewBin] = useState({ zoneId: '', warehouseId: '', name: '', code: '' });
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ type: 'warehouse' | 'zone' | 'bin'; id: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [createConfirmation, setCreateConfirmation] = useState<'warehouse' | 'zone' | 'bin' | null>(null);
  const [saving, setSaving] = useState(false);
  const [stockWarehouse, setStockWarehouse] = useState<Warehouse | null>(null);
  const [viewing, setViewing] = useState<Warehouse | null>(null);
  const [warehouseStock, setWarehouseStock] = useState<WarehouseStockRow[]>([]);
  const [stockLoading, setStockLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get<{ warehouses: Warehouse[] }>('/master-data/warehouses');
      setWarehouses(res.data.warehouses);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load warehouses. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = warehouses.filter((w) =>
    w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    w.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const { page, totalPages, total, pageItems, setPage } = usePagination(filtered);

  /** Everything currently sitting in a warehouse — stock is the ledger sum, so
   *  it is read from the inventory endpoint rather than the warehouse tables. */
  const viewWarehouseStock = async (w: Warehouse) => {
    setStockWarehouse(w);
    setWarehouseStock([]);
    setStockLoading(true);
    try {
      const res = await axiosClient.get<{ stock: WarehouseStockRow[] }>('/inventory/stock', {
        params: { warehouseId: w.id },
      });
      setWarehouseStock((res.data.stock ?? []).filter((r) => Number(r.quantity) !== 0));
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load warehouse stock');
      setStockWarehouse(null);
    } finally {
      setStockLoading(false);
    }
  };

  const openEditWarehouse = (warehouse: Warehouse) => {
    setEditingWarehouse(warehouse);
    setEditWarehouseForm({
      name: warehouse.name,
      code: warehouse.code,
      address: warehouse.address ?? '',
      identifier: warehouse.identifier === 'FINISHED' ? 'FINISHED' : 'MATERIAL',
    });
    setError('');
  };

  const saveWarehouseEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWarehouse || !editWarehouseForm.name.trim()) return;
    setSaving(true);
    try {
      await axiosClient.patch(`/master-data/warehouses/${editingWarehouse.id}`, {
        name: editWarehouseForm.name.trim(),
        address: editWarehouseForm.address.trim() || null,
        identifier: editWarehouseForm.identifier,
      });
      setEditingWarehouse(null);
      setError('');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to update warehouse');
    } finally {
      setSaving(false);
    }
  };

  const addWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWarehouse.name || !newWarehouse.code) return;
    setCreateConfirmation('warehouse');
  };

  const confirmAddWarehouse = async () => {
    setSaving(true);
    try {
      await axiosClient.post('/master-data/warehouses', newWarehouse);
      setNewWarehouse({ name: '', code: '', address: '', identifier: 'MATERIAL' });
      setShowAdd(false);
      setCreateConfirmation(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to create warehouse');
      setCreateConfirmation(null);
    } finally {
      setSaving(false);
    }
  };

  const addZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZone.name || !newZone.code) return;
    setCreateConfirmation('zone');
  };

  const confirmAddZone = async () => {
    setSaving(true);
    try {
      await axiosClient.post('/master-data/zones', newZone);
      setNewZone({ warehouseId: '', name: '', code: '' });
      setAddingZoneTo(null);
      setCreateConfirmation(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to create zone');
      setCreateConfirmation(null);
    } finally {
      setSaving(false);
    }
  };

  const addBin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBin.name || !newBin.code) return;
    setCreateConfirmation('bin');
  };

  const confirmAddBin = async () => {
    setSaving(true);
    try {
      await axiosClient.post('/master-data/bins', newBin);
      setNewBin({ zoneId: '', warehouseId: '', name: '', code: '' });
      setAddingBinTo(null);
      setCreateConfirmation(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to create bin');
      setCreateConfirmation(null);
    } finally {
      setSaving(false);
    }
  };

  const deleteWarehouse = async (id: string) => {
    setDeleteConfirmation({ type: 'warehouse', id });
  };

  const deleteZone = async (id: string) => {
    setDeleteConfirmation({ type: 'zone', id });
  };

  const deleteBin = async (id: string) => {
    setDeleteConfirmation({ type: 'bin', id });
  };

  const confirmDelete = async () => {
    if (!deleteConfirmation) return;
    setIsDeleting(true);
    try {
      const endpoint = 
        deleteConfirmation.type === 'warehouse' ? `/master-data/warehouses/${deleteConfirmation.id}` :
        deleteConfirmation.type === 'zone' ? `/master-data/zones/${deleteConfirmation.id}` :
        `/master-data/bins/${deleteConfirmation.id}`;
      await axiosClient.delete(endpoint);
      setDeleteConfirmation(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to delete');
      setDeleteConfirmation(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="w-full mx-auto space-y-6">
      {/* 1. Action Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink">Warehouse Setup</h2>
          <PageDescription>Warehouses → Zones → Bins spatial hierarchy for stock location tracking.</PageDescription>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowAdd(!showAdd)} className="btn-3d px-4 h-9">
            <span className="flex items-center gap-1.5 text-white text-xs font-semibold">
              Add Warehouse
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* 2. Add Warehouse Modal */}
      <WarehouseFormModal
        open={showAdd}
        form={newWarehouse}
        setForm={setNewWarehouse}
        onClose={() => setShowAdd(false)}
        onSubmit={addWarehouse}
        error={error}
      />

      <WarehouseFormModal
        open={editingWarehouse !== null}
        mode="edit"
        form={editWarehouseForm}
        setForm={setEditWarehouseForm}
        onClose={() => setEditingWarehouse(null)}
        onSubmit={saveWarehouseEdit}
        error={error}
      />

      {/* 3. Warehouse table */}
      <div className="bg-surface rounded-xl overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-3 w-20" />
                <Skeleton className="ml-auto h-4 w-20 rounded" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState title="No warehouses yet." hint="Add one to start mapping your storage locations." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-faint">
                    <th className="px-4 py-3 font-semibold">Warehouse</th>
                    <th className="px-4 py-3 font-semibold">Code</th>
                    <th className="px-4 py-3 text-right font-semibold">Zones</th>
                    <th className="px-4 py-3 text-right font-semibold">Bins</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((w) => {
                    const isOpen = expandedWarehouseId === w.id;
                    const binCount = w.zones.reduce((sum, z) => sum + z.bins.length, 0);

                    return (
                      <Fragment key={w.id}>
                        <tr className="border-b border-line hover:bg-surface-2/50">
                          <td className="px-4 py-3">
                            <p title={w.name} className="text-xs font-bold text-ink leading-none max-w-[220px] truncate">
                              {w.name}
                            </p>
                            <span
                              className={`mt-1 inline-block rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white ${
                                w.identifier === 'FINISHED' ? 'bg-emerald-600' : 'bg-slate-600'
                              }`}
                            >
                              {w.identifier === 'FINISHED' ? 'Finished' : 'Material'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="tabular-nums text-[10px] text-ink-muted">{w.code}</span>
                          </td>
                          <td className="px-4 py-3 text-right text-[11px] font-semibold text-ink-muted">
                            {w.zones.length}
                          </td>
                          <td className="px-4 py-3 text-right text-[11px] font-semibold text-ink-muted">
                            {binCount}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider  ${
                                statusBadge[w.status] || statusBadge.ACTIVE
                              }`}
                            >
                              {w.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <ViewButton onClick={() => setViewing(w)} />
                              <button
                                onClick={() => viewWarehouseStock(w)}
                                className="rounded-md bg-sky-600 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-sky-700"
                                title="View materials in this warehouse"
                              >
                                Stock
                              </button>
                              <button
                                onClick={() => {
                                  // Opening a warehouse closes the previous one, and
                                  // its open zone goes with it.
                                  setExpandedWarehouseId(isOpen ? null : w.id);
                                  setExpandedZoneId(null);
                                }}
                                className="rounded-md bg-slate-600 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-slate-700"
                                title={isOpen ? 'Hide zones' : 'Manage zones and bins'}
                              >
                                {isOpen ? 'Hide' : 'Zones'}
                              </button>
                              <button
                                onClick={() => openEditWarehouse(w)}
                                className="rounded-md bg-slate-700 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-slate-800"
                                title="Edit warehouse (name, address, holds)"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => deleteWarehouse(w.id)}
                                className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-rose-700"
                                title="Delete warehouse"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>

                        {isOpen && (
                          <tr className="border-b border-line">
                            <td colSpan={6} className="bg-surface-2/50 px-4 py-3">
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                                    Zones
                                  </p>
                                  <button
                                    onClick={() => {
                                      setAddingZoneTo(addingZoneTo === w.id ? null : w.id);
                                      setNewZone({ ...newZone, warehouseId: w.id });
                                    }}
                                    className="flex items-center gap-1 text-[10px] font-semibold text-[#EA4335] hover:underline"
                                  >
                                    Add Zone
                                  </button>
                                </div>

                                {addingZoneTo === w.id && (
                                  <form onSubmit={addZone} className="flex gap-2">
                                    <input
                                      value={newZone.name}
                                      onChange={(e) => setNewZone({ ...newZone, name: e.target.value })}
                                      placeholder="Zone name (e.g. Raw Materials)"
                                      className="h-8 flex-1 rounded-lg border border-line bg-surface px-3 text-xs focus:outline-none focus:border-[#EA4335]"
                                    />
                                    <input
                                      value={newZone.code}
                                      onChange={(e) => setNewZone({ ...newZone, code: e.target.value })}
                                      placeholder="Code (e.g. Z-RM)"
                                      className="h-8 w-36 rounded-lg border border-line bg-surface px-3 text-xs focus:outline-none focus:border-[#EA4335]"
                                    />
                                    <button type="submit" className="btn-3d px-3 h-8">
                                      <span className="text-white text-[10px] font-semibold">Add</span>
                                    </button>
                                  </form>
                                )}

                                {w.zones.length === 0 && (
                                  <p className="text-[10px] text-ink-faint">No zones in this warehouse.</p>
                                )}

                                {w.zones.map((z) => (
                                  <div key={z.id} className="rounded-lg bg-surface">
                                    <div
                                      role="button"
                                      tabIndex={0}
                                      onClick={() =>
                                        setExpandedZoneId(expandedZoneId === z.id ? null : z.id)
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                          e.preventDefault();
                                          setExpandedZoneId(expandedZoneId === z.id ? null : z.id);
                                        }
                                      }}
                                      className="w-full flex items-center justify-between px-3 py-2 hover:bg-surface-2 text-left cursor-pointer"
                                    >
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs font-semibold text-ink">{z.name}</span>
                                        <span className="text-[10px] text-ink-faint tabular-nums">{z.code}</span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] text-ink-faint">{z.bins.length} bins</span>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            deleteZone(z.id);
                                          }}
                                          className="rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white transition-colors hover:bg-rose-700"
                                          title="Delete zone"
                                        >
                                          Delete
                                        </button>
                                      </div>
                                    </div>

                                    {expandedZoneId === z.id && (
                                      <div className="px-3 py-2 space-y-2">
                                        <div className="flex items-center justify-between">
                                          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">
                                            Bins / Racks
                                          </p>
                                          <button
                                            onClick={() => {
                                              setAddingBinTo(addingBinTo === z.id ? null : z.id);
                                              setNewBin({ ...newBin, zoneId: z.id, warehouseId: w.id });
                                            }}
                                            className="flex items-center gap-1 text-[10px] font-semibold text-[#EA4335] hover:underline"
                                          >
                                            Add Bin
                                          </button>
                                        </div>

                                        {addingBinTo === z.id && (
                                          <form onSubmit={addBin} className="flex gap-2">
                                            <input
                                              value={newBin.name}
                                              onChange={(e) => setNewBin({ ...newBin, name: e.target.value })}
                                              placeholder="Bin name (e.g. Shelf A1)"
                                              className="h-8 flex-1 rounded-lg border border-line bg-surface px-3 text-xs focus:outline-none focus:border-[#EA4335]"
                                            />
                                            <input
                                              value={newBin.code}
                                              onChange={(e) => setNewBin({ ...newBin, code: e.target.value })}
                                              placeholder="Code (e.g. B-A1)"
                                              className="h-8 w-32 rounded-lg border border-line bg-surface px-3 text-xs focus:outline-none focus:border-[#EA4335]"
                                            />
                                            <button type="submit" className="btn-3d px-3 h-8">
                                              <span className="text-white text-[10px] font-semibold">Add</span>
                                            </button>
                                          </form>
                                        )}

                                        {z.bins.length === 0 ? (
                                          <p className="text-[10px] text-ink-faint pl-6">No bins in this zone.</p>
                                        ) : (
                                          z.bins.map((b) => (
                                            <div key={b.id} className="flex items-center justify-between gap-2 pl-6">
                                              <div className="flex items-center gap-2">
                                                <span className="text-[11px] text-ink-muted">{b.name}</span>
                                                <span className="text-[10px] text-ink-faint tabular-nums">{b.code}</span>
                                              </div>
                                              <button
                                                onClick={() => deleteBin(b.id)}
                                                className="rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white transition-colors hover:bg-rose-700"
                                                title="Delete bin"
                                              >
                                                Delete
                                              </button>
                                            </div>
                                          ))
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
          </>
        )}
      </div>
      {/* Warehouse details modal */}
      {viewing && (
        <DetailsModal
          title={viewing.name}
          subtitle={<span className="tabular-nums">{viewing.code}</span>}
          status={{ label: viewing.status, className: statusBadge[viewing.status] || statusBadge.ACTIVE }}
          onClose={() => setViewing(null)}
          sections={[
            {
              title: 'Overview',
              fields: [
                { label: 'Warehouse', value: detailValue(viewing.name) },
                { label: 'Code', value: <span className="tabular-nums">{viewing.code}</span> },
                {
                  label: 'Holds',
                  value: viewing.identifier === 'FINISHED' ? 'Finished goods' : 'Material (raw & packaging)',
                },
                { label: 'Zones', value: viewing.zones.length },
                {
                  label: 'Bins',
                  value: viewing.zones.reduce((sum, z) => sum + z.bins.length, 0),
                },
              ],
            },
            {
              title: 'Location',
              fields: [{ label: 'Address', value: detailValue(viewing.address), wide: true }],
            },
            {
              title: `Zones & bins ( ${viewing.zones.length})`,
              fields: [
                {
                  label: 'Layout',
                  wide: true,
                  value:
                    viewing.zones.length === 0 ? (
                      '—'
                    ) : (
                      <div className="space-y-1.5">
                        {viewing.zones.map((z) => (
                          <div key={z.id} className="rounded-lg bg-surface-2 px-2 py-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <p title={z.name} className="text-[11px] font-semibold text-ink truncate">{z.name}</p>
                              <span className="text-[9px] tabular-nums text-ink-faint shrink-0">{z.code}</span>
                            </div>
                            <p
                              title={z.bins.map((b) => b.name).join(', ')}
                              className="text-[10px] text-ink-muted mt-0.5 truncate"
                            >
                              {z.bins.length === 0 ? 'No bins' : z.bins.map((b) => b.name).join(' · ')}
                            </p>
                          </div>
                        ))}
                      </div>
                    ),
                },
              ],
            },
          ]}
        />
      )}

      {/* Warehouse stock modal */}
      <WarehouseStockModal
        warehouse={stockWarehouse}
        stock={warehouseStock}
        loading={stockLoading}
        formatQty={formatQty}
        onClose={() => setStockWarehouse(null)}
      />

      {/* Delete Confirmation Modal */}
      {deleteConfirmation && (
        <DeleteConfirmationModal
          title={
            deleteConfirmation.type === 'warehouse' ? 'Delete Warehouse' :
            deleteConfirmation.type === 'zone' ? 'Delete Zone' :
            'Delete Bin'
          }
          description={`This ${deleteConfirmation.type} will be permanently deleted. This action cannot be undone.`}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteConfirmation(null)}
          isLoading={isDeleting}
        />
      )}

      {/* Create Warehouse Confirmation Modal */}
      {createConfirmation === 'warehouse' && (
        <ConfirmationModal
          type="create"
          title="Create Warehouse"
          description="Add this new warehouse to the system."
          onConfirm={confirmAddWarehouse}
          onCancel={() => setCreateConfirmation(null)}
          isLoading={saving}
        />
      )}

      {/* Create Zone Confirmation Modal */}
      {createConfirmation === 'zone' && (
        <ConfirmationModal
          type="create"
          title="Create Zone"
          description="Add this new zone to the warehouse."
          onConfirm={confirmAddZone}
          onCancel={() => setCreateConfirmation(null)}
          isLoading={saving}
        />
      )}

      {/* Create Bin Confirmation Modal */}
      {createConfirmation === 'bin' && (
        <ConfirmationModal
          type="create"
          title="Create Bin"
          description="Add this new bin to the zone."
          onConfirm={confirmAddBin}
          onCancel={() => setCreateConfirmation(null)}
          isLoading={saving}
        />
      )}
    </div>
  );
}
