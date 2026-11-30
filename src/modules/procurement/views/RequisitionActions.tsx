import { useEffect, useState } from 'react';
import { Check, X, Eye, Plus, Trash2, Loader2 } from 'lucide-react';
import { axiosClient } from '../../../lib/axiosClient';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { RequisitionReviewModal } from '../components/RequisitionReviewModal';
import { ConfirmationModal } from '../../../components/ui/ConfirmationModal';
import { PageDescription } from '../../../components/ui/PageDescription';
import { PackQuantityPreview } from '../../../components/ui/PackQuantityPreview';
import { formatQty } from '../../../lib/format';

const reqStatusBadge: Record<string, string> = {
  DRAFT: 'bg-slate-600 text-white',
  PENDING_APPROVAL: 'bg-amber-600 text-white',
  APPROVED: 'bg-emerald-600 text-white',
  REJECTED: 'bg-rose-600 text-white',
};

interface SupplierDetail {
  id: string;
  name: string;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
}

interface MaterialOption {
  id: string;
  name: string;
  sku: string;
  unitOfMeasure: string;
  type: 'RAW' | 'PACKAGING' | 'FINISHED';
  suppliers?: Array<{ supplier: SupplierDetail }>;
}

interface RequisitionItem {
  id: string;
  materialId: string;
  quantity: string | number;
  unitOfMeasure: string;
  material?: MaterialOption;
}

interface RequisitionDetail {
  id: string;
  number: string;
  status: string;
  notes?: string | null;
  createdAt?: string;
  requestedBy?: { fullName?: string; email?: string };
  items: RequisitionItem[];
  purchaseOrders?: Array<{ id: string; number: string; status: string }>;
}

interface EditItem {
  materialId: string;
  quantity: string;
  unitOfMeasure: string;
}

export default function RequisitionActions({ searchQuery = '' }: { searchQuery?: string }) {
  const [requisitions, setRequisitions] = useState<any[]>([]);
  const [materials, setMaterials] = useState<MaterialOption[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState<RequisitionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editItems, setEditItems] = useState<EditItem[]>([]);
  const [editNotes, setEditNotes] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [actionConfirmation, setActionConfirmation] = useState<'approve' | 'reject' | null>(null);

  const loadRequisitions = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get<{ requisitions: any[] }>('/procurement/requisitions');
      // Filter: only PENDING_APPROVAL
      const filtered = res.data.requisitions.filter((r) => r.status === 'PENDING_APPROVAL');
      setRequisitions(filtered);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load requisitions. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequisitions();
  }, []);

  // Materials for the "add item" picker — finished products are never requisitioned.
  useEffect(() => {
    axiosClient
      .get<{ materials: MaterialOption[] }>('/master-data/materials')
      .then((res) => setMaterials(res.data.materials.filter((m) => m.type !== 'FINISHED')))
      .catch(() => {});
  }, []);

  const filteredRequisitions = requisitions.filter((r) =>
    r.number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (r.requestedBy?.fullName ?? '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const materialFor = (materialId: string): MaterialOption | undefined =>
    materials.find((m) => m.id === materialId) ??
    selected?.items.find((i) => i.materialId === materialId)?.material;

  const suppliersFor = (materialId: string) =>
    materialFor(materialId)?.suppliers?.map((s) => s.supplier) ?? [];

  const markDirty = () => setDirty(true);

  const updateItem = (idx: number, patch: Partial<EditItem>) => {
    setEditItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
    markDirty();
  };

  const selectMaterial = (idx: number, materialId: string) => {
    const unitOfMeasure = materials.find((m) => m.id === materialId)?.unitOfMeasure ?? '';
    updateItem(idx, { materialId, unitOfMeasure });
  };

  const addItem = () => {
    setEditItems((prev) => [...prev, { materialId: '', quantity: '', unitOfMeasure: '' }]);
    markDirty();
  };

  const removeItem = (idx: number) => {
    setEditItems((prev) => prev.filter((_, i) => i !== idx));
    markDirty();
  };

  const openReview = async (id: string) => {
    setDetailLoading(true);
    setError('');
    try {
      const res = await axiosClient.get<{ requisition: RequisitionDetail }>(
        `/procurement/requisitions/${id}`
      );
      const r = res.data.requisition;
      setSelected(r);
      setEditItems(
        r.items.map((i) => ({
          materialId: i.materialId,
          quantity: String(i.quantity),
          unitOfMeasure: i.unitOfMeasure,
        }))
      );
      setEditNotes(r.notes ?? '');
      setDirty(false);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load requisition details');
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setSelected(null);
    setDetailLoading(false);
    setEditItems([]);
    setEditNotes('');
    setDirty(false);
    setActionConfirmation(null);
  };

  const validateItems = () => {
    if (editItems.length === 0) {
      setError('Add at least one item');
      return false;
    }
    if (
      editItems.some(
        (it) => !it.materialId || !(Number(it.quantity) > 0) || !it.unitOfMeasure
      )
    ) {
      setError('Every item needs a material and a quantity greater than zero');
      return false;
    }
    return true;
  };

  const saveItems = async (): Promise<boolean> => {
    if (!selected || !validateItems()) return false;
    setSaving(true);
    try {
      const res = await axiosClient.patch<{ requisition: RequisitionDetail }>(
        `/procurement/requisitions/${selected.id}/items`,
        {
          notes: editNotes,
          items: editItems.map((it) => ({
            materialId: it.materialId,
            quantity: Number(it.quantity),
            unitOfMeasure: it.unitOfMeasure,
          })),
        }
      );
      setSelected(res.data.requisition);
      setDirty(false);
      setError('');
      return true;
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to save requisition changes');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleAction = (action: 'approve' | 'reject') => {
    // Rejecting does not need valid line items; editing only matters for approval.
    if (action === 'approve' && !validateItems()) return;
    setActionConfirmation(action);
  };

  const confirmAction = async () => {
    if (!selected || !actionConfirmation) return;
    setIsProcessing(true);
    try {
      if (dirty && actionConfirmation === 'approve') {
        const saved = await saveItems();
        if (!saved) {
          setActionConfirmation(null);
          return;
        }
      }
      await axiosClient.patch(
        `/procurement/requisitions/${selected.id}/${actionConfirmation}`
      );
      setActionConfirmation(null);
      closeDetail();
      loadRequisitions();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Action failed');
      setActionConfirmation(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const canEdit =
    selected?.status === 'PENDING_APPROVAL' &&
    (selected?.purchaseOrders?.length ?? 0) === 0;

  return (
    <div className="w-full mx-auto space-y-6">
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink">Requisition Approvals</h2>
          <PageDescription>Review, adjust and approve pending requisitions.</PageDescription>
        </div>
      </div>

      {error && !selected && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">{error}</div>
      )}

      {/* 2. Requisitions List */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-surface border border-line rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-4 w-20 rounded" />
                </div>
                <Skeleton className="h-2 w-48" />
                <Skeleton className="h-2 w-64" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-8 w-24 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-xl overflow-hidden">
          {filteredRequisitions.length === 0 ? (
            <EmptyState title="No pending requisitions." />
          ) : (
            filteredRequisitions.map((r) => (
              <div key={r.id} className="border-b border-line p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-ink">{r.number}</span>
                    <span className={`rounded-full inline-block text-center min-w-[78px] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider  ${reqStatusBadge[r.status]}`}>{r.status}</span>
                  </div>
                  <p className="text-[10px] text-ink-faint">Requested by: {r.requestedBy?.fullName} · {r.items?.length} line(s)</p>
                  <p className="text-[10px] text-ink-muted mb-2">
                    {r.items?.map((i: any) => `${i.material?.name} ( ${formatQty(i.quantity, i.unitOfMeasure)})`).join(', ')}
                  </p>
                  {r.notes && <p className="text-[9px] text-ink-muted italic">Notes: {r.notes}</p>}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => openReview(r.id)}
                    className="h-8 px-3 rounded-lg border border-line text-ink-muted text-[11px] font-semibold flex items-center gap-1 hover:bg-surface-2"
                  >
                    <Eye className="w-3 h-3" /> Review
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 3. Review / Edit modal */}
      <RequisitionReviewModal
        detailLoading={detailLoading}
        selected={selected}
        error={error}
        editItems={editItems}
        editNotes={editNotes}
        setEditNotes={setEditNotes}
        markDirty={markDirty}
        dirty={dirty}
        saving={saving}
        isProcessing={isProcessing}
        canEdit={canEdit}
        reqStatusBadge={reqStatusBadge}
        materials={materials}
        materialFor={materialFor}
        suppliersFor={suppliersFor}
        PackQuantityPreview={PackQuantityPreview}
        onClose={closeDetail}
        onAddItem={addItem}
        onRemoveItem={removeItem}
        onSelectMaterial={selectMaterial}
        onUpdateItem={updateItem}
        onSaveItems={saveItems}
        onAction={handleAction}
      />

      {/* 4. Approve / Reject confirmation */}
      {actionConfirmation && (
        <ConfirmationModal
          type={actionConfirmation === 'approve' ? 'action' : 'delete'}
          title={actionConfirmation === 'approve' ? 'Approve Requisition' : 'Reject Requisition'}
          description={
            actionConfirmation === 'approve'
              ? 'The edited requisition will be approved and forwarded to procurement.'
              : 'This requisition will be rejected and the requester will be notified.'
          }
          onConfirm={confirmAction}
          onCancel={() => setActionConfirmation(null)}
          isLoading={isProcessing || saving}
        />
      )}
    </div>
  );
}
