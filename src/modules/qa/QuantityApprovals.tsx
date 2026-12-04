import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Clock, Loader } from 'lucide-react';
import { axiosClient } from '../../lib/axiosClient';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { QuantityRejectModal } from './components/QuantityRejectModal';
import { PageDescription } from '../../components/ui/PageDescription';
import { DetailsModal } from '../../components/ui/DetailsModal';
import { formatQty, formatNumber } from '../../lib/format';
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

interface HistoryAdjustment extends Adjustment {
  status: string;
  decidedAt?: string | null;
  rejectionReason?: string | null;
  appliedAt?: string | null;
  approvedBy?: { fullName?: string } | null;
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
  const [history, setHistory] = useState<HistoryAdjustment[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Adjustment | null>(null);
  const [viewingHistory, setViewingHistory] = useState<HistoryAdjustment | null>(null);

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<Adjustment | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setHistoryLoading(true);
    try {
      const [pendingRes, historyRes] = await Promise.all([
        axiosClient.get('/quality/quantity-adjustments/pending', { params: { limit: 100 } }),
        axiosClient.get('/quality/quantity-adjustments/history', { params: { limit: 100 } }),
      ]);
      setAdjustments(pendingRes.data.adjustments || []);
      setHistory(historyRes.data.adjustments || []);
      setError('');
    } catch (err: any) {
      setError(apiError(err, 'Failed to load pending quantity changes'));
    } finally {
      setLoading(false);
      setHistoryLoading(false);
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

      {/* History — corrections already decided */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <p className="text-[11px] font-bold text-ink">Approval history</p>
            <p className="text-[10px] text-ink-faint">
              Corrections already approved or rejected, newest decision first.
            </p>
          </div>
          <span className="text-[9px] font-semibold text-ink-faint">
            {formatNumber(history.length)} record(s)
          </span>
        </div>

        {historyLoading ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ) : history.length === 0 ? (
          <EmptyState
            title="No decisions yet"
            hint="Approved and rejected quantity corrections appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3 font-bold">Decided</th>
                  <th className="px-4 py-3 font-bold">Material</th>
                  <th className="px-4 py-3 font-bold">Reference</th>
                  <th className="px-4 py-3 font-bold">Change</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold">Decided by</th>
                  <th className="px-4 py-3 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {history.map((adjustment) => {
                  const diff = Number(adjustment.difference);
                  const approved = adjustment.status === 'APPROVED';
                  return (
                    <tr key={adjustment.id} className="border-b border-line hover:bg-surface-2/50 last:border-0">
                      <td className="px-4 py-3 whitespace-nowrap text-[11px] text-ink-muted">
                        {adjustment.decidedAt
                          ? new Date(adjustment.decidedAt).toLocaleString()
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[13px] font-bold leading-tight text-ink truncate max-w-[260px]">
                          {adjustment.material?.name ?? '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[11px] font-medium text-ink-2">
                        {referenceLabel(adjustment)}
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
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white ${
                            approved ? 'bg-emerald-600' : 'bg-rose-600'
                          }`}
                        >
                          {adjustment.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[11px] text-ink-muted">
                        {adjustment.approvedBy?.fullName ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setViewingHistory(adjustment)}
                          className="rounded-md bg-slate-700 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-slate-800"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
                  value: <span className="tabular-nums">{viewing.id}</span>,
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

      {/* Decided correction details */}
      {viewingHistory && (
        <DetailsModal
          title={viewingHistory.material?.name ?? 'Quantity correction'}
          subtitle={viewingHistory.material?.sku ? `SKU ${viewingHistory.material.sku}` : undefined}
          status={{
            label: viewingHistory.status,
            className:
              viewingHistory.status === 'APPROVED' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white',
          }}
          onClose={() => setViewingHistory(null)}
          sections={[
            {
              title: 'Reference',
              fields: [
                { label: 'Reference', value: referenceLabel(viewingHistory) },
                { label: 'Source', value: viewingHistory.source === 'INSPECTION' ? 'QA Inspection' : 'Manual proposal' },
              ],
            },
            {
              title: 'Correction',
              fields: [
                {
                  label: 'Current quantity',
                  value: formatQty(viewingHistory.oldQuantity, viewingHistory.material?.unitOfMeasure),
                },
                {
                  label: 'Proposed quantity',
                  value: formatQty(viewingHistory.newQuantity, viewingHistory.material?.unitOfMeasure),
                },
                {
                  label: 'Difference',
                  value: formatQty(viewingHistory.difference, viewingHistory.material?.unitOfMeasure),
                },
                {
                  label: 'Reason code',
                  value: (viewingHistory.reasonCode ?? 'ADJUSTMENT').replace('_', ' '),
                },
                { label: 'Notes', wide: true, value: viewingHistory.reason ?? '—' },
              ],
            },
            {
              title: 'Decision',
              fields: [
                { label: 'Status', value: viewingHistory.status },
                { label: 'Decided by', value: viewingHistory.approvedBy?.fullName ?? '—' },
                {
                  label: 'Decided at',
                  value: viewingHistory.decidedAt
                    ? new Date(viewingHistory.decidedAt).toLocaleString()
                    : '—',
                },
                {
                  label: 'Applied to stock',
                  value: viewingHistory.appliedAt
                    ? new Date(viewingHistory.appliedAt).toLocaleString()
                    : '—',
                },
                {
                  label: 'Rejection reason',
                  wide: true,
                  value: viewingHistory.rejectionReason ?? '—',
                },
              ],
            },
            {
              title: 'Request',
              fields: [
                { label: 'Requested by', value: viewingHistory.requestedBy?.fullName ?? '—' },
                {
                  label: 'Requested at',
                  value: new Date(viewingHistory.requestedAt).toLocaleString(),
                },
                { label: 'Unit of measure', value: viewingHistory.material?.unitOfMeasure ?? '—' },
              ],
            },
          ]}
        />
      )}

      {/* Reject Modal */}
      <QuantityRejectModal
        target={rejectTarget}
        reason={rejectReason}
        setReason={setRejectReason}
        busy={busyId !== null}
        onClose={() => setRejectTarget(null)}
        onConfirm={reject}
      />
    </div>
  );
}
