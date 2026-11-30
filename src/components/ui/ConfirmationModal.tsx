import { Loader2 } from 'lucide-react';
import { Modal, type ModalSize } from './Modal';

export type ConfirmationType = 'delete' | 'create' | 'update' | 'submit' | 'action';

export interface ConfirmationModalProps {
  open?: boolean;
  isOpen?: boolean;
  type?: ConfirmationType;
  title: string;
  subtitle?: React.ReactNode;
  message?: React.ReactNode;
  description?: React.ReactNode;
  onConfirm: () => void;
  onCancel?: () => void;
  onClose?: () => void;
  isLoading?: boolean;
  confirmText?: string;
  cancelText?: string;
  isDangerous?: boolean;
  confirmDisabled?: boolean;
  /** Validation/API error to display inside the confirmation modal. */
  error?: string | null;
  size?: ModalSize;
  children?: React.ReactNode;
}

const DEFAULT_CONFIRM_TEXT: Record<ConfirmationType, string> = {
  delete: 'Delete',
  create: 'Create',
  update: 'Save',
  submit: 'Submit',
  action: 'Confirm',
};

const LOADING_CONFIRM_TEXT: Record<ConfirmationType, string> = {
  delete: 'Deleting…',
  create: 'Creating…',
  update: 'Saving…',
  submit: 'Submitting…',
  action: 'Processing…',
};

export function ConfirmationModal({
  open,
  isOpen,
  type = 'action',
  title,
  subtitle,
  message,
  description,
  onConfirm,
  onCancel,
  onClose,
  isLoading = false,
  confirmText,
  cancelText = 'Cancel',
  isDangerous,
  confirmDisabled = false,
  error,
  size = 'sm',
  children,
}: ConfirmationModalProps) {
  const resolvedOpen = open ?? isOpen ?? true;
  const resolvedCancel = onCancel ?? onClose ?? (() => {});
  const isDangerVariant = Boolean(isDangerous || type === 'delete');
  const displayMessage =
    message ?? description ?? (children ? undefined : 'Are you sure you want to proceed?');

  const finalConfirmText = confirmText || DEFAULT_CONFIRM_TEXT[type];
  const loadingText = LOADING_CONFIRM_TEXT[type];

  return (
    <Modal
      open={resolvedOpen}
      onClose={resolvedCancel}
      title={title}
      subtitle={subtitle}
      variant={isDangerVariant ? 'danger' : 'confirm'}
      size={size}
      closeOnBackdrop={!isLoading}
      footer={
        <>
          <button
            type="button"
            onClick={resolvedCancel}
            disabled={isLoading}
            className="px-4 py-2 rounded-full text-xs font-semibold text-ink-muted hover:text-ink hover:bg-surface-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading || confirmDisabled}
            className={`px-5 py-2 rounded-full text-white text-xs font-semibold transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer shadow-xs ${
              isDangerVariant
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-[#EA4335] hover:bg-[#d9382a]'
            }`}
          >
            {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {isLoading ? loadingText : finalConfirmText}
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
