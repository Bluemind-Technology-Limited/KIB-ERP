import { useId } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal, type ModalSize } from './Modal';

export interface FormModalProps {
  open?: boolean;
  onClose: () => void;
  title: string;
  subtitle?: React.ReactNode;
  onSubmit: (e: React.FormEvent) => void;
  submitLabel?: string;
  cancelLabel?: string;
  isSubmitting?: boolean;
  submitDisabled?: boolean;
  error?: string | null;
  size?: ModalSize;
  footer?: React.ReactNode;
  extraActions?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Global Form Modal template:
 * - Clean header with bold title & close button
 * - Scrollable form body with pill-styled inputs
 * - Pinned footer with Cancel + rounded-full primary Submit button
 */
export function FormModal({
  open = true,
  onClose,
  title,
  subtitle,
  onSubmit,
  submitLabel = 'Save',
  cancelLabel = 'Cancel',
  isSubmitting = false,
  submitDisabled = false,
  error,
  size = 'lg',
  footer,
  extraActions,
  children,
}: FormModalProps) {
  const formId = useId();

  const defaultButtons = (
    <>
      <button
        type="button"
        onClick={onClose}
        disabled={isSubmitting}
        className="px-4 py-2 rounded-full text-xs font-semibold text-ink-muted hover:text-ink hover:bg-surface-2 transition-colors disabled:opacity-50 cursor-pointer"
      >
        {cancelLabel}
      </button>
      <button
        type="submit"
        form={formId}
        disabled={isSubmitting || submitDisabled}
        className="px-5 py-2 rounded-full bg-[#EA4335] hover:bg-[#d9382a] text-white text-xs font-semibold transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
      >
        {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        {submitLabel}
      </button>
    </>
  );

  const resolvedFooter =
    footer !== undefined ? (
      footer
    ) : extraActions ? (
      <div className="flex w-full items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">{extraActions}</div>
        <div className="flex items-center gap-2.5">{defaultButtons}</div>
      </div>
    ) : (
      defaultButtons
    );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      variant="form"
      size={size}
      closeOnBackdrop={!isSubmitting}
      footer={resolvedFooter}
    >
      <form id={formId} onSubmit={onSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}
        {children}
      </form>
    </Modal>
  );
}
