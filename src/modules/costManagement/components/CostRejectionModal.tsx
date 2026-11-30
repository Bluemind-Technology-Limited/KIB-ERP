import { Modal } from '../../../components/ui/Modal';

interface CostRejectionModalProps {
  selectedApproval: any;
  rejectionReason: string;
  setRejectionReason: (reason: string) => void;
  isProcessing: boolean;
  onClose: () => void;
  onConfirm: (approval: any) => void;
}

export function CostRejectionModal({
  selectedApproval,
  rejectionReason,
  setRejectionReason,
  isProcessing,
  onClose,
  onConfirm,
}: CostRejectionModalProps) {
  if (!selectedApproval) return null;

  return (
    <Modal onClose={onClose}>
      <div className="bg-surface rounded-lg shadow-xl max-w-md w-full p-8">
        <h3 className="text-xl font-bold text-ink mb-6 dark:text-ink-faint">Reject Cost Change</h3>

        <p className="text-ink-muted mb-6 dark:text-ink-faint">
          Please provide a reason for rejecting this cost change. This will be visible to the requester.
        </p>

        <textarea
          value={rejectionReason}
          onChange={(e) => setRejectionReason(e.target.value)}
          placeholder="Enter rejection reason..."
          rows={4}
          className="w-full px-4 py-3 border border-line-strong rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none mb-6 dark:border-gray-500/30"
          disabled={isProcessing}
        />

        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="flex-1 px-4 py-3 border border-line-strong text-ink-2 rounded-lg font-medium hover:bg-surface-2 transition-colors disabled:opacity-50 dark:border-gray-500/30 dark:text-ink-faint dark:hover:bg-surface-20/10"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(selectedApproval)}
            disabled={isProcessing || !rejectionReason.trim()}
            className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            {isProcessing ? 'Rejecting...' : 'Confirm Rejection'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

