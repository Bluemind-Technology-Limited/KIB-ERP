import { Modal } from '../../../components/ui/Modal';

interface HoldLineModalProps {
  holdTarget: { materialName: string; onHold: boolean } | null;
  holdReason: string;
  setHoldReason: (reason: string) => void;
  savingHold: boolean;
  onClose: () => void;
  onConfirm: () => void;
  error?: string | null;
}

export function HoldLineModal({
  holdTarget,
  holdReason,
  setHoldReason,
  savingHold,
  onClose,
  onConfirm,
  error,
}: HoldLineModalProps) {
  if (!holdTarget) return null;

  return (
    <Modal onClose={() => !savingHold && onClose()} error={error}>
      <div className="bg-surface rounded-xl w-full max-w-sm p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-ink">
              {holdTarget.onHold ? 'Put line on hold' : 'Resume line'}
            </h3>
            <p className="text-[10px] text-ink-faint mt-1 truncate">{holdTarget.materialName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={savingHold}
            className="text-ink-faint hover:text-ink-muted"
          >
            ✕
          </button>
        </div>

        <p className="text-[11px] text-ink-muted">
          {holdTarget.onHold
            ? 'A held line is left out of LPO selection until it is resumed.'
            : 'This line will be available for LPO selection again.'}
        </p>

        {holdTarget.onHold && (
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Reason (optional)</label>
            <textarea
              value={holdReason}
              onChange={(e) => setHoldReason(e.target.value)}
              rows={2}
              placeholder="e.g. price under review"
              className="w-full rounded-lg border border-line px-3 py-2 text-xs focus:outline-none focus:border-[#EA4335]"
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            disabled={savingHold}
            className="h-9 px-4 rounded-lg border border-line text-xs font-semibold text-ink-muted disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={savingHold}
            className="btn-3d px-4 h-9 disabled:opacity-50"
          >
            <span className="text-white text-xs font-semibold">
              {savingHold ? 'Saving…' : holdTarget.onHold ? 'Put on hold' : 'Resume line'}
            </span>
          </button>
        </div>
      </div>
    </Modal>
  );
}

