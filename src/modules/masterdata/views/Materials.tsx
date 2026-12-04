import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { axiosClient } from '../../../lib/axiosClient';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ConfirmationModal } from '../../../components/ui/ConfirmationModal';
import { DetailsModal, ViewButton, detailValue } from '../../../components/ui/DetailsModal';
import { PageDescription } from '../../../components/ui/PageDescription';
import { Pagination } from '../../../components/ui/Pagination';
import { usePagination } from '../../../hooks/usePagination';
import {
  MaterialFormModal,
  type Material,
  type SupplierOption,
} from '../components/MaterialFormModal';

const typeBadge: Record<string, string> = {
  RAW: 'bg-amber-600 text-white',
  PACKAGING: 'bg-sky-600 text-white',
  FINISHED: 'bg-emerald-600 text-white',
};
const statusBadge: Record<string, string> = {
  ACTIVE: 'bg-emerald-600 text-white',
  INACTIVE: 'bg-slate-600 text-white',
};

export default function Materials({ searchQuery = '' }: { searchQuery?: string }) {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Material | null>(null);
  const [viewing, setViewing] = useState<Material | null>(null);
  const [filter, setFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get<{ materials: Material[] }>('/master-data/materials', {
        params: { type: filter || undefined, supplierId: supplierFilter || undefined },
      });
      setMaterials(res.data.materials);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load materials. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filter, supplierFilter]);

  // Suppliers for the tag filter + modal multi-select.
  useEffect(() => {
    axiosClient
      .get<{ suppliers: SupplierOption[] }>('/master-data/suppliers')
      .then((res) => setSuppliers(res.data.suppliers))
      .catch(() => {});
  }, []);

  const openAdd = () => {
    setEditing(null);
    setShowModal(true);
  };

  const openEdit = (m: Material) => {
    setEditing(m);
    setShowModal(true);
  };

  const deleteMaterial = async (id: string) => {
    setDeleteConfirmation(id);
  };

  const confirmDelete = async () => {
    if (!deleteConfirmation) return;
    setIsDeleting(true);
    try {
      await axiosClient.delete(`/master-data/materials/${deleteConfirmation}`);
      setError('');
      setDeleteConfirmation(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to delete material');
      setDeleteConfirmation(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const filtered = materials
    .filter((m) => m.type !== 'FINISHED')
    .filter((m) =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.traceabilityCode ?? '').toLowerCase().includes(searchQuery.toLowerCase())
    );

  const { page, totalPages, total, pageItems, setPage } = usePagination(filtered);

  return (
    <div className="w-full mx-auto space-y-6">
      {/* 1. Action Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink">Material Master</h2>
          <PageDescription>Raw and packaging materials with their traceability codes and suppliers.</PageDescription>
        </div>
        <div className="flex gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
          >
            <option value="">All types</option>
            <option value="RAW">Raw</option>
            <option value="PACKAGING">Packaging</option>
          </select>
          <select
            value={supplierFilter}
            onChange={(e) => setSupplierFilter(e.target.value)}
            className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
          >
            <option value="">All suppliers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <button onClick={openAdd} className="btn-3d px-4 h-9 shrink-0">
            <span className="flex items-center gap-1.5 text-white text-xs font-semibold whitespace-nowrap">
              <Plus className="w-3.5 h-3.5 shrink-0" /> Add Material
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">{error}</div>
      )}

      {/* 2. Table */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton cols={8} rows={6} />
        ) : filtered.length === 0 ? (
          <EmptyState title="No materials found." />
        ) : (
          <>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-faint">
                  <th className="px-4 py-3 font-semibold">Material</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Suppliers</th>
                  <th className="px-4 py-3 font-semibold">UoM</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((m) => (
                  <tr key={m.id} className="border-b border-line hover:bg-surface-2/50">
                    <td className="px-4 py-3">
                      <div>
                        <p title={m.name} className="text-xs font-bold text-ink leading-none max-w-[180px] truncate">{m.name}</p>
                        {m.traceabilityCode && (
                          <p className="text-[9px] text-ink-faint mt-0.5">
                            code <span className="tabular-nums">{m.traceabilityCode}</span>
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span title={m.type} className={`rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider w-20  ${typeBadge[m.type]}`}>{m.type}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {(m.suppliers ?? []).length === 0 ? (
                          <span className="text-[10px] text-ink-faint">—</span>
                        ) : (
                          (m.suppliers ?? []).map(({ supplier }) => (
                            <span key={supplier.id} title={supplier.name} className="rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white bg-slate-600 truncate max-w-[100px]">
                              {supplier.name}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-muted">{m.unitOfMeasure}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider  ${statusBadge[m.status] || statusBadge.ACTIVE}`}>{m.status}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <ViewButton onClick={() => setViewing(m)} />
                        <button
                          onClick={() => openEdit(m)}
                          className="rounded-md bg-sky-600 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-sky-700"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => deleteMaterial(m.id)}
                          className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-rose-700"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
            <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
          </>
        )}
      </div>

      {/* Details Modal */}
      {viewing && (
        <DetailsModal
          title={viewing.name}
          subtitle={<span className="tabular-nums">{viewing.sku}</span>}
          status={{ label: viewing.status, className: statusBadge[viewing.status] || statusBadge.ACTIVE }}
          onClose={() => setViewing(null)}
          sections={[
            {
              title: 'Identification',
              fields: [
                { label: 'Material', value: detailValue(viewing.name) },
                { label: 'SKU', value: <span className="tabular-nums">{viewing.sku}</span> },
                {
                  label: 'Type',
                  value: (
                    <span className={`rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider  ${typeBadge[viewing.type]}`}>
                      {viewing.type}
                    </span>
                  ),
                },
                { label: 'Category', value: detailValue(viewing.category) },
                {
                  label: 'Traceability code',
                  value: viewing.traceabilityCode ? (
                    <span className="tabular-nums">{viewing.traceabilityCode}</span>
                  ) : (
                    <span className="text-ink-faint">Not set</span>
                  ),
                },
              ],
            },
            {
              title: 'Storing',
              fields: [
                { label: 'Unit of measure', value: detailValue(viewing.unitOfMeasure) },
                {
                  label: 'Pack',
                  value: `${viewing.packSize ?? 1} ${viewing.packUnit ?? 'KG'}`,
                },
                { label: 'Lot tracking', value: viewing.requiresLot ? 'Lot tracked' : 'No lot' },
              ],
            },
            {
              title: 'Suppliers',
              fields: [
                {
                  label: `Suppliers ( ${(viewing.suppliers ?? []).length})`,
                  wide: true,
                  value:
                    (viewing.suppliers ?? []).length === 0 ? (
                      '—'
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {(viewing.suppliers ?? []).map(({ supplier }) => (
                          <span
                            key={supplier.id}
                            className="rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white bg-slate-600"
                          >
                            {supplier.name}
                          </span>
                        ))}
                      </div>
                    ),
                },
              ],
            },
          ]}
        />
      )}

      {/* 3. Add/Edit Modal */}
      {showModal && (
        <MaterialFormModal
          key={editing?.id ?? 'new'}
          open={showModal}
          editing={editing}
          suppliers={suppliers}
          onClose={() => {
            setShowModal(false);
            setEditing(null);
          }}
          onSaved={load}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmation && (
        <ConfirmationModal
          type="delete"
          title="Delete Material"
          description="This material will be permanently deleted. This action cannot be undone."
          onConfirm={confirmDelete}
          onCancel={() => {
            if (!isDeleting) setDeleteConfirmation(null);
          }}
          isLoading={isDeleting}
        />
      )}
    </div>
  );
}
