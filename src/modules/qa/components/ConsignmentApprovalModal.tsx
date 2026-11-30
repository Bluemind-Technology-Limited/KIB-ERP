import { Modal } from '../../../components/ui/Modal';

interface ConsignmentApprovalModalProps {
  open: boolean;
  saving: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConsignmentApprovalModal({
  open,
  saving,
  onClose,
  onConfirm,
}: ConsignmentApprovalModalProps) {
  if (!open) return null;

  return (
    <Modal onClose={onClose}>
      <div className="bg-surface rounded-xl w-full max-w-md p-5 space-y-4">
        <h3 className="text-sm font-bold text-ink-2">Approve Consignment?</h3>
        <p className="text-xs text-ink-muted">
          All items have passed QA checks. Approve to release consignment for inventory distribution.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 border border-line text-ink-2 font-semibold rounded-lg hover:bg-surface-2"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={saving}
            className="flex-1 px-4 py-2 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 disabled:opacity-50"
          >
            {saving ? 'Approving...' : 'Approve'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

