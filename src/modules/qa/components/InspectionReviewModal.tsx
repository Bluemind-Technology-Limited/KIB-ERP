import { CheckCircle2, ExternalLink, Loader2, Paperclip, Trash2, Upload, XCircle } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { ModalAlert } from '../../../components/ui/ModalAlert';

interface InspectionReviewModalProps {
  reviewing: any;
  reviewForm: { setNumber: string; quantity: string; notes: string; correctionNote: string };
  setReviewForm: (form: { setNumber: string; quantity: string; notes: string; correctionNote: string }) => void;
  reviewError: string | null;
  savingReview: string | null;
  busyId: string | null;
  previewLotCode: (batchLot: any, setNumber: string) => string | null;
  onClose: () => void;
  onSaveComment: () => void;
  onDecide: (decision: 'release' | 'reject') => void;
  onUploadDoc: (inspection: any, file: File) => void;
  onRequestDeleteDoc: (inspection: any) => void;
}

export function InspectionReviewModal({
  reviewing,
  reviewForm,
  setReviewForm,
  reviewError,
  savingReview,
  busyId,
  previewLotCode,
  onClose,
  onSaveComment,
  onDecide,
  onUploadDoc,
  onRequestDeleteDoc,
}: InspectionReviewModalProps) {
  if (!reviewing) return null;

  const quantityChanged =
    reviewing.inspectionType === 'GRN' &&
    Boolean(reviewForm.quantity.trim()) &&
    Number(reviewForm.quantity) !== Number(reviewing.receivedQuantity);

  return (
    <Modal onClose={onClose}>
      <div className="bg-surface rounded-xl w-full max-w-lg p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-ink truncate">{reviewing.material?.name ?? 'Inspection'}</h3>
            <p className="text-[10px] text-ink-faint mt-1">
              {reviewing.material?.sku ?? ''}
              {reviewing.referenceLabel ? ` · ${reviewing.referenceLabel}` : ' · GRN'}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={!!savingReview} className="text-ink-faint hover:text-ink-muted">✕</button>
        </div>

        <ModalAlert message={reviewError} />

        <div className="rounded-lg border border-line bg-surface-2/70 px-3 py-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Batch Status</p>
            <p className="text-[11px] text-ink">{reviewing.batchLot?.status ?? '—'}</p>
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Lot Code</p>
            <p className={`text-[11px] tabular-nums ${reviewing.batchLot?.lotCode ? 'text-ink' : 'text-amber-600 dark:text-amber-300'}`}>
              {reviewing.batchLot?.lotCode ?? 'Not set'}
            </p>
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Receiving Warehouse</p>
            <p className="text-[11px] text-ink">{reviewing.warehouse?.name ?? '—'}</p>
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface-2/70 px-3 py-2.5 space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
            Material Set Number
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={reviewForm.setNumber}
            onChange={(e) => setReviewForm({ ...reviewForm, setNumber: e.target.value })}
            placeholder="e.g. 7"
            className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs tabular-nums focus:outline-none focus:border-[#EA4335]"
          />
          <p className="text-[9px] text-ink-faint">
            The system assigns the next number automatically. Edit it to correct the lot code — vendor, ingredient and year stay fixed.
          </p>
          {(() => {
            const preview = previewLotCode(reviewing.batchLot, reviewForm.setNumber);
            const current = reviewing.batchLot?.lotCode ?? null;
            if (preview && preview !== current) {
              return <p className="text-[10px] tabular-nums font-semibold text-ink">New lot code: {preview}</p>;
            }
            if (current) {
              return <p className="text-[10px] tabular-nums text-ink-muted">Lot code: {current}</p>;
            }
            return (
              <p className="text-[9px] text-amber-600 dark:text-amber-300">
                Lot code cannot be built until the supplier vendor code and material traceability code are set.
              </p>
            );
          })()}
        </div>

        {reviewing.inspectionType === 'GRN' && (
          <div className="rounded-lg border border-line bg-surface-2/70 px-3 py-2.5 space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
              Received quantity (QA edit)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0.0001"
                step="any"
                value={reviewForm.quantity}
                onChange={(e) => setReviewForm({ ...reviewForm, quantity: e.target.value })}
                className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs tabular-nums focus:outline-none focus:border-[#EA4335]"
              />
              <span className="shrink-0 text-[10px] font-semibold text-ink-muted">
                {reviewing.receivedUnitOfMeasure ?? reviewing.material?.unitOfMeasure ?? 'unit'}
              </span>
            </div>
            <p className="text-[9px] text-ink-faint">
              Saving a new quantity sends a correction request to the Head of QC. Approved
              corrections update the GRN line, stock ledger and PO received balance.
            </p>
            {(quantityChanged || reviewing.quantityCorrection) && (
              <div className="space-y-1 pt-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                  Correction note {quantityChanged ? '*' : ''}
                </label>
                <textarea
                  value={reviewForm.correctionNote}
                  onChange={(e) => setReviewForm({ ...reviewForm, correctionNote: e.target.value })}
                  rows={2}
                  placeholder="Why the received quantity changed — shown in Quantity Approvals"
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs focus:outline-none focus:border-[#EA4335] resize-none"
                />
              </div>
            )}
            {reviewing.quantityCorrection && (
              <p className="rounded-md border border-amber-300/60 bg-amber-50 px-2 py-1.5 text-[10px] font-semibold text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
                Correction submitted: {String(reviewing.quantityCorrection.oldQuantity)} →{' '}
                {String(reviewing.quantityCorrection.newQuantity)}{' '}
                {reviewing.receivedUnitOfMeasure ?? reviewing.material?.unitOfMeasure ?? 'unit'} — awaiting Head of QC approval.
              </p>
            )}
          </div>
        )}

        <div className="rounded-lg border border-line bg-surface-2/70 px-3 py-2.5 space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">QA Comments</label>
          <textarea
            value={reviewForm.notes}
            onChange={(e) => setReviewForm({ ...reviewForm, notes: e.target.value })}
            rows={3}
            placeholder="Observations, test results, reasons…"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs focus:outline-none focus:border-[#EA4335] resize-none"
          />
        </div>

        <div className="rounded-lg border border-line bg-surface-2/70 px-3 py-2.5 space-y-2">
          <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">Review document</p>

          {reviewing.reviewDocumentUrl ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-surface px-2.5 py-2">
              <span className="inline-flex items-center gap-1 min-w-0 text-[10px] font-semibold text-ink-2">
                <Paperclip className="w-3 h-3 shrink-0 text-ink-faint" />
                <span className="truncate">{reviewing.reviewDocumentName ?? 'Document'}</span>
              </span>

              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={reviewing.reviewDocumentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 h-6 px-2 rounded-md border border-line text-[9px] font-semibold text-ink-muted hover:bg-surface-2"
                >
                  <ExternalLink className="w-3 h-3" /> View
                </a>
                <label
                  className={`inline-flex items-center gap-1 h-6 px-2 rounded-md border border-line text-[9px] font-semibold text-ink-muted cursor-pointer hover:bg-surface-2 ${busyId === reviewing.id ? 'opacity-60 pointer-events-none' : ''}`}
                >
                  {busyId === reviewing.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                  {busyId === reviewing.id ? 'Uploading…' : 'Replace'}
                  <input
                    type="file"
                    className="hidden"
                    disabled={busyId === reviewing.id}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) onUploadDoc(reviewing, file);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => onRequestDeleteDoc(reviewing)}
                  disabled={busyId === reviewing.id}
                  className="inline-flex items-center gap-1 h-6 px-2 rounded-md border border-rose-200 text-[9px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>
            </div>
          ) : (
            <label
              className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border border-line bg-surface text-[10px] font-semibold text-ink-muted cursor-pointer hover:bg-surface-2 ${busyId === reviewing.id ? 'opacity-60 pointer-events-none' : ''}`}
            >
              {busyId === reviewing.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
              {busyId === reviewing.id ? 'Uploading…' : 'Upload document'}
              <input
                type="file"
                className="hidden"
                disabled={busyId === reviewing.id}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) onUploadDoc(reviewing, file);
                }}
              />
            </label>
          )}

          <p className="text-[9px] text-ink-faint">Any format — PDF, Word or image.</p>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            disabled={!!savingReview}
            className="h-9 px-4 rounded-lg border border-line text-xs font-semibold text-ink-muted disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSaveComment}
            disabled={!!savingReview}
            className="h-9 px-4 rounded-lg border border-line text-xs font-semibold text-ink-2 hover:bg-surface-2 disabled:opacity-50"
          >
            {savingReview === 'comment' ? 'Saving…' : 'Save changes'}
          </button>
          <button
            type="button"
            onClick={() => onDecide('reject')}
            disabled={!!savingReview}
            className="h-9 px-4 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10"
          >
            <span className="flex items-center gap-1.5">
              <XCircle className="w-3.5 h-3.5" /> {savingReview === 'reject' ? 'Rejecting…' : 'Reject'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onDecide('release')}
            disabled={!!savingReview}
            className="btn-3d px-4 h-9 disabled:opacity-50"
          >
            <span className="flex items-center gap-1.5 text-white text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> {savingReview === 'release' ? 'Releasing…' : 'Release'}
            </span>
          </button>
        </div>
      </div>
    </Modal>
  );
}

