import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, AlertTriangle, Info, CheckCircle2 } from 'lucide-react';
import { ModalAlert } from './ModalAlert';

export type ModalVariant = 'default' | 'form' | 'confirm' | 'danger' | 'info';
export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';

export interface ModalProps {
  open?: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: React.ReactNode;
  variant?: ModalVariant;
  size?: ModalSize;
  children: React.ReactNode;
  footer?: React.ReactNode;
  headerActions?: React.ReactNode;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  /** Validation/API error rendered as a standard alert inside the modal. */
  error?: string | null;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  '2xl': 'max-w-3xl',
  '3xl': 'max-w-4xl',
};

const VARIANT_ICON: Record<ModalVariant, React.ReactNode> = {
  default: null,
  form: null,
  confirm: <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />,
  danger: <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />,
  info: <Info className="w-4 h-4 text-sky-500 shrink-0" />,
};

let activeModalCount = 0;
let previousBodyOverflow: string | null = null;
const modalStack: symbol[] = [];

export function Modal({
  open = true,
  onClose,
  title,
  subtitle,
  variant = 'default',
  size = 'md',
  children,
  footer,
  headerActions,
  closeOnBackdrop = true,
  closeOnEscape,
  error,
}: ModalProps) {
  const onCloseRef = useRef(onClose);
  const canCloseOnEscapeRef = useRef(closeOnEscape ?? closeOnBackdrop);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    canCloseOnEscapeRef.current = closeOnEscape ?? closeOnBackdrop;
  }, [closeOnEscape, closeOnBackdrop]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    const token = Symbol('modal');
    modalStack.push(token);

    if (activeModalCount === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeModalCount += 1;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        canCloseOnEscapeRef.current &&
        modalStack[modalStack.length - 1] === token
      ) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      const idx = modalStack.lastIndexOf(token);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }
      activeModalCount = Math.max(0, activeModalCount - 1);
      if (activeModalCount === 0) {
        document.body.style.overflow = previousBodyOverflow ?? '';
        previousBodyOverflow = null;
      }
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const hasHeader = Boolean(title || subtitle || headerActions);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={closeOnBackdrop ? onClose : undefined}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${SIZE_CLASSES[size]} rounded-2xl bg-surface border border-line shadow-2xl overflow-hidden flex flex-col max-h-[90vh]`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        {hasHeader && (
          <div className="px-5 py-4 border-b border-line flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-start gap-2.5 min-w-0">
              {VARIANT_ICON[variant] && (
                <div className="mt-0.5">{VARIANT_ICON[variant]}</div>
              )}
              <div className="min-w-0">
                {title && (
                  <h3 className="text-sm font-bold text-ink truncate">{title}</h3>
                )}
                {subtitle && (
                  <div className="text-xs text-ink-muted mt-0.5">{subtitle}</div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {headerActions}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-6">
          {error && <ModalAlert message={error} className="mb-3" />}
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="px-5 py-3.5 border-t border-line bg-surface-2/60 flex items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
