import { Loader2 } from 'lucide-react';
import { Modal, type ModalSize } from './Modal';

export interface DangerModalProps {
  open?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
  onCancel?: () => void;
  onConfirm: () => void;
  title: string;
  subtitle?: React.ReactNode;
  description?: React.ReactNode;
  message?: React.ReactNode;
  confirmLabel?: string;
  loadingLabel?: string;
  cancelLabel?: string;
  isLoading?: boolean;
  confirmDisabled?: boolean;
  error?: string | null;
  size?: ModalSize;
  children?: React.ReactNode;
}

/**
 * Global Danger Modal template:
 * - Destructive/irreversible action confirmation (delete, reject, close out)
 * - Uses Modal variant="danger" with rose Confirm button and rounded-full controls
 */
export function DangerModal({
  open,
  isOpen,
  onClose,
  onCancel,
  onConfirm,
  title,
  subtitle,
  description,
  message,
  confirmLabel = 'Delete',
  loadingLabel,
  cancelLabel = 'Cancel',
  isLoading = false,
  confirmDisabled = false,
  error,
  size = 'sm',
  children,
}: DangerModalProps) {
  const resolvedOpen = open ?? isOpen ?? true;
  const resolvedClose = onClose ?? onCancel ?? (() => {});
  const resolvedLoadingLabel =
    loadingLabel ?? (confirmLabel === 'Delete' ? 'Deleting…' : 'Processing…');
  const displayMessage =
    description ?? message ?? (children ? undefined : 'This action cannot be undone.');

  return (
    <Modal
      open={resolvedOpen}
      onClose={resolvedClose}
      title={title}
      subtitle={subtitle}
      variant="danger"
      size={size}
      closeOnBackdrop={!isLoading}
      footer={
        <>
          <button
            type="button"
            onClick={resolvedClose}
            disabled={isLoading}
            className="px-4 py-2 rounded-full text-xs font-semibold text-ink-muted hover:text-ink hover:bg-surface-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading || confirmDisabled}
            className="px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {isLoading ? resolvedLoadingLabel : confirmLabel}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {displayMessage !== undefined && (
          <div className="text-xs text-ink-muted leading-relaxed">{displayMessage}</div>
        )}
        {children}
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}
