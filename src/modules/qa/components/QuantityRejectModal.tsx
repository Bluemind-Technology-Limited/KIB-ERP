import { Modal } from '../../../components/ui/Modal';

interface QuantityRejectModalProps {
  target: {
    material?: { name?: string };
    oldQuantity: number | string;
    newQuantity: number | string;
  } | null;
  reason: string;
  setReason: (reason: string) => void;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function QuantityRejectModal({
  target,
  reason,
  setReason,
  busy,
  onClose,
  onConfirm,
}: QuantityRejectModalProps) {
  if (!target) return null;

  return (
    <Modal onClose={onClose}>
      <div className="w-full max-w-md space-y-4 rounded-xl bg-surface p-5">
        <h3 className="text-sm font-bold text-ink-2">Reject quantity change?</h3>
        <p className="text-xs text-ink-muted">
          {target.material?.name}: {target.oldQuantity} → {target.newQuantity}
        </p>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason for rejection (required)"
          rows={3}
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-faint focus:outline-none focus:border-rose-300 dark:focus:border-rose-500/30"
        />
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg bg-slate-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={busy || !reason.trim()}
            className="flex-1 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
          >
            {busy ? 'Rejecting…' : 'Reject'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

