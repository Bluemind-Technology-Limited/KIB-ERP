import { Modal, type ModalSize } from './Modal';
import { Button } from './Button';

/**
 * Shared "View details" modal.
 *
 * Tables keep a compact set of columns and push everything else (notes, ids,
 * dates, related records) into this modal. One component so every module shows
 * details the same way.
 */

export interface DetailField {
  label: string;
  value: React.ReactNode;
  /** Render across the full width — use for long text such as notes. */
  wide?: boolean;
}

export interface DetailSection {
  title?: string;
  fields: DetailField[];
}

export interface DetailsModalProps {
  open?: boolean;
  onClose: () => void;
  title: string;
  subtitle?: React.ReactNode;
  status?: { label: string; className?: string };
  sections?: DetailSection[];
  children?: React.ReactNode;
  size?: ModalSize;
  footer?: React.ReactNode;
}

export function DetailsModal({
  open = true,
  onClose,
  title,
  subtitle,
  status,
  sections,
  children,
  size = 'xl',
  footer,
}: DetailsModalProps) {
  const statusBadge = status ? (
    <div
      className={`rounded-full inline-flex items-center justify-center px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${
        status.className ?? 'bg-slate-600 text-white'
      }`}
    >
      {status.label}
    </div>
  ) : undefined;

  const resolvedFooter =
    footer !== undefined ? (
      footer
    ) : (
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 rounded-full border border-line bg-surface text-xs font-semibold text-ink hover:bg-surface-2 transition-colors cursor-pointer"
      >
        Close
      </button>
    );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      variant="info"
      size={size}
      headerActions={statusBadge}
      footer={resolvedFooter}
    >
      <div className="space-y-4">
        {sections?.map((section, i) => (
          <div
            key={i}
            className="rounded-xl border border-line bg-surface-2/60 px-4 py-3 space-y-2.5"
          >
            {section.title && (
              <p className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                {section.title}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
              {section.fields.map((field, j) => (
                <div key={j} className={field.wide ? 'sm:col-span-2' : undefined}>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-ink-faint">
                    {field.label}
                  </p>
                  <div className="text-xs text-ink break-words mt-0.5">{field.value}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {children}
      </div>
    </Modal>
  );
}

/** Row action that opens a DetailsModal. Stops the click bubbling to row handlers. */
export function ViewButton({
  onClick,
  label = 'View',
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <Button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10px] font-semibold leading-normal"
      title="View details"
    >
      {label}
    </Button>
  );
}

/** Renders a value safely inside a details field. */
// eslint-disable-next-line react-refresh/only-export-components
export function detailValue(value: unknown, fallback = '—'): React.ReactNode {
  if (value === null || value === undefined || value === '') return fallback;
  return value as React.ReactNode;
}

/** Formats a date for a details field. */
// eslint-disable-next-line react-refresh/only-export-components
export function detailDate(value: unknown, withTime = false): string {
  if (!value) return '—';
  const date = new Date(value as string);
  if (Number.isNaN(date.getTime())) return '—';
  return withTime ? date.toLocaleString() : date.toLocaleDateString();
}
