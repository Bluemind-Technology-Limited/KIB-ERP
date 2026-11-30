import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Clock, Loader } from 'lucide-react';
import { axiosClient } from '../../lib/axiosClient';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { PageDescription } from '../../components/ui/PageDescription';
import { DetailsModal } from '../../components/ui/DetailsModal';
import { formatQty } from '../../lib/format';
import { useAuthStore } from '../../stores/useAuthStore';

interface Adjustment {
  id: string;
  oldQuantity: string | number;
  newQuantity: string | number;
  difference: string | number;
  reasonCode?: string | null;
  reason?: string | null;
  requestedAt: string;
  source?: string | null;
  material: { id: string; name: string; sku: string; unitOfMeasure: string };
  requestedBy?: { fullName?: string; role?: string } | null;
  consignment?: { id: string; consignmentNumber: string; status: string } | null;
  consignmentItem?: { id: string; distributedQty: string | number } | null;
  inspection?: { id: string; referenceId: string | null } | null;
  grnItem?: { id: string; grn?: { id: string; number: string } | null } | null;
}

function apiError(err: any, fallback: string) {
  return err?.response?.data?.error || err?.message || fallback;
}

function referenceLabel(adjustment: Adjustment) {
  return (
    adjustment.consignment?.consignmentNumber ??
    adjustment.grnItem?.grn?.number ??
    '—'
  );
}

export default function QuantityApprovals() {
  const user = useAuthStore((state) => state.user);
  const isApprover = user?.role === 'HEAD_OF_QC' || user?.role === 'SUPER_ADMIN';

  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Adjustment | null>(null);

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<Adjustment | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/quality/quantity-adjustments/pending', {
        params: { limit: 100 },
      });
      setAdjustments(res.data.adjustments || []);
      setError('');
    } catch (err: any) {
      setError(apiError(err, 'Failed to load pending quantity changes'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const approve = async (adjustment: Adjustment) => {
    setBusyId(adjustment.id);
    try {
      await axiosClient.post(`/quality/quantity-adjustments/${adjustment.id}/approve`);
      setError('');
      setViewing(null);
      await load();
    } catch (err: any) {
      setError(apiError(err, 'Failed to approve quantity change'));
    } finally {
      setBusyId(null);
    }
  };

  const reject = async () => {
    if (!rejectTarget || !rejectReason.trim()) return;
    setBusyId(rejectTarget.id);
    try {
      await axiosClient.post(`/quality/quantity-adjustments/${rejectTarget.id}/reject`, {
        rejectionReason: rejectReason.trim(),
      });
      setRejectTarget(null);
      setViewing(null);
      setRejectReason('');
      setError('');
      await load();
    } catch (err: any) {
      setError(apiError(err, 'Failed to reject quantity change'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto w-full space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink">Quantity Approvals</h2>
          <PageDescription>
            Approve or reject quantity corrections raised by QA during inspections. Approved
            corrections update the GRN line, stock ledger and PO received balance.
          </PageDescription>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl bg-blue-600 px-4 py-3 text-white">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-blue-100">
            Awaiting approval
          </p>
          <p className="text-2xl font-bold leading-tight">{adjustments.length}</p>
        </div>
        <Clock className="h-8 w-8 text-blue-200" />
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg bg-rose-600 px-4 py-3 text-xs font-semibold text-white">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-line bg-surface p-4">
              <Skeleton className="mb-3 h-4 w-48" />
              <Skeleton className="mb-2 h-3 w-full" />
              <Skeleton className="h-3 w-80" />
            </div>
          ))}
        </div>
      ) : adjustments.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-8">
          <EmptyState
            title="No quantity changes pending"
            hint="Quantity corrections raised during QA inspections appear here for approval."
          />
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3 font-bold">Material</th>
                  <th className="px-4 py-3 font-bold">Reference</th>
                  <th className="px-4 py-3 font-bold">Change</th>
                  <th className="px-4 py-3 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {adjustments.map((adjustment) => {
                  const diff = Number(adjustment.difference);
                  return (
                    <tr key={adjustment.id} className="border-b border-line hover:bg-surface-2/50">
                      <td className="px-4 py-3">
                        <p className="text-[13px] font-bold leading-tight text-ink truncate max-w-[320px]">
                          {adjustment.material?.name ?? '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="text-[11px] font-medium text-ink-2">
                          {referenceLabel(adjustment)}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white ${
                            diff < 0 ? 'bg-rose-600' : 'bg-emerald-600'
                          }`}
                        >
                          {diff > 0 ? '+' : ''}
                          {formatQty(diff, adjustment.material?.unitOfMeasure)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setViewing(adjustment)}
                            className="rounded-md bg-slate-700 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-slate-800"
                          >
                            View
                          </button>
                          {isApprover && (
                            <>
                              <button
                                onClick={() => approve(adjustment)}
                                disabled={busyId === adjustment.id}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                              >
                                {busyId === adjustment.id && (
                                  <Loader className="h-3 w-3 animate-spin" />
                                )}
                                Approve
                              </button>
                              <button
                                onClick={() => setRejectTarget(adjustment)}
                                disabled={busyId === adjustment.id}
                                className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Details */}
      {viewing && (
        <DetailsModal
          title={viewing.material?.name ?? 'Quantity correction'}
          subtitle={viewing.material?.sku ? `SKU ${viewing.material.sku}` : undefined}
          status={{ label: 'Pending', className: 'bg-amber-500 text-white' }}
          onClose={() => setViewing(null)}
          sections={[
            {
              title: 'Reference',
              fields: [
                { label: 'Reference', value: referenceLabel(viewing) },
                {
                  label: 'Consignment status',
                  value: viewing.consignment?.status ?? '—',
                },
                {
                  label: 'Source',
                  value:
                    viewing.source === 'INSPECTION' ? 'QA Inspection' : 'Manual proposal',
                },
              ],
            },
            {
              title: 'Correction',
              fields: [
                {
                  label: 'Current quantity',
                  value: formatQty(viewing.oldQuantity, viewing.material?.unitOfMeasure),
                },
                {
                  label: 'Proposed quantity',
                  value: formatQty(viewing.newQuantity, viewing.material?.unitOfMeasure),
                },
                {
                  label: 'Difference',
                  value: formatQty(viewing.difference, viewing.material?.unitOfMeasure),
                },
                {
                  label: 'Reason code',
                  value: (viewing.reasonCode ?? 'ADJUSTMENT').replace('_', ' '),
                },
                {
                  label: 'Notes',
                  wide: true,
                  value: viewing.reason ?? '—',
                },
              ],
            },
            {
              title: 'Request',
              fields: [
                { label: 'Requested by', value: viewing.requestedBy?.fullName ?? '—' },
                {
                  label: 'Requested at',
                  value: new Date(viewing.requestedAt).toLocaleString(),
                },
                {
                  label: 'Unit of measure',
                  value: viewing.material?.unitOfMeasure ?? '—',
                },
                {
                  label: 'Adjustment ID',
                  value: <span className="font-mono">{viewing.id}</span>,
                },
              ],
            },
          ]}
          footer={
            isApprover ? (
              <>
                <button
                  onClick={() => setRejectTarget(viewing)}
                  disabled={busyId === viewing.id}
                  className="rounded-md bg-rose-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
                >
                  Reject
                </button>
                <button
                  onClick={() => approve(viewing)}
                  disabled={busyId === viewing.id}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                >
                  {busyId === viewing.id && <Loader className="h-3.5 w-3.5 animate-spin" />}
                  Approve
                </button>
              </>
            ) : undefined
          }
        />
      )}

      {/* Reject Modal */}
      {rejectTarget && (
        <Modal onClose={() => setRejectTarget(null)}>
          <div className="w-full max-w-md space-y-4 rounded-xl bg-surface p-5">
            <h3 className="text-sm font-bold text-ink-2">Reject quantity change?</h3>
            <p className="text-xs text-ink-muted">
              {rejectTarget.material?.name}: {rejectTarget.oldQuantity} → {rejectTarget.newQuantity}
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejection (required)"
              rows={3}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-faint focus:outline-none focus:border-rose-300 dark:focus:border-rose-500/30"
            />
            <div className="flex gap-3">
              <button
                onClick={() => setRejectTarget(null)}
                className="flex-1 rounded-lg bg-slate-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={reject}
                disabled={busyId !== null || !rejectReason.trim()}
                className="flex-1 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
              >
                {busyId ? 'Rejecting…' : 'Reject'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
