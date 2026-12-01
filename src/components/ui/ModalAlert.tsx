import { useEffect, useRef } from 'react';
import { AlertCircle } from 'lucide-react';

/**
 * Standard error alert shown inside any modal. Solid KIB red with white bold
 * text — one colour, no border/tint, so it reads the same in light and dark.
 *
 * When it appears (or its message changes) it scrolls the nearest scrollable
 * ancestor back to the top, so a submit error that renders above a long form
 * is never hidden out of view.
 */
export function ModalAlert({
  message,
  className = '',
}: {
  message?: string | null;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!message || !ref.current) return;

    let parent: HTMLElement | null = ref.current.parentElement;
    while (parent) {
      const style = window.getComputedStyle(parent);
      const scrollable =
        /(auto|scroll)/.test(style.overflowY) && parent.scrollHeight > parent.clientHeight;
      if (scrollable) {
        parent.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      parent = parent.parentElement;
    }
  }, [message]);

  if (!message) return null;

  return (
    <div
      ref={ref}
      role="alert"
      className={`flex items-start gap-2 rounded-lg bg-[#EA4335] px-3.5 py-2.5 text-white ${className}`}
    >
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <p className="text-[11px] font-semibold leading-4 break-words">{message}</p>
    </div>
  );
}
