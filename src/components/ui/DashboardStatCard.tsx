import { ArrowDown, ArrowUp, ArrowUpRight } from 'lucide-react';

export type StatCardColor = 'purple' | 'blue' | 'emerald' | 'amber' | 'red';

const DOT_COLOR_MAP: Record<StatCardColor, string> = {
  purple: 'bg-violet-400 dark:bg-violet-400/80',
  blue: 'bg-sky-400 dark:bg-sky-400/80',
  emerald: 'bg-emerald-500 dark:bg-emerald-400/80',
  amber: 'bg-amber-400 dark:bg-amber-400/80',
  red: 'bg-[#EA4335] dark:bg-[#EA4335]/85',
};

const DEFAULT_SERIES = [3, 2, 4, 3, 2, 1, 2, 2, 3, 5, 3, 4];

export interface DashboardStatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: 'up' | 'down' | 'neutral';
  color?: StatCardColor;
  /** Values from 0 to 5 representing dot height per column */
  series?: number[];
  onClick?: () => void;
  className?: string;
}

export function DashboardStatCard({
  title,
  value,
  subtitle,
  trend,
  color = 'blue',
  series = DEFAULT_SERIES,
  onClick,
  className = '',
}: DashboardStatCardProps) {
  const dotClass = DOT_COLOR_MAP[color];
  const maxRows = 5;

  return (
    <div
      onClick={onClick}
      className={`group rounded-xl border border-line bg-surface p-5 transition-all duration-200 hover:shadow-md ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {/* Top row: Title + optional Arrow button */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-ink truncate">{title}</p>
        {onClick && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink-muted transition-colors group-hover:bg-surface-3 group-hover:text-ink">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        )}
      </div>

      {/* Bottom row: Metric + Dot-matrix sparkline */}
      <div className="mt-5 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-ink">
              {value}
            </span>
            {trend === 'up' && (
              <ArrowUp className="h-4 w-4 shrink-0 text-emerald-500" />
            )}
            {trend === 'down' && (
              <ArrowDown className="h-4 w-4 shrink-0 text-rose-500" />
            )}
          </div>
          {subtitle && (
            <p className="mt-1 text-xs font-medium text-ink-muted truncate">
              {subtitle}
            </p>
          )}
        </div>

        {/* Dot-matrix sparkline */}
        <div className="flex items-end gap-1 shrink-0" aria-hidden="true">
          {series.map((height, colIdx) => {
            const clamped = Math.max(1, Math.min(maxRows, Math.round(height)));
            return (
              <div key={colIdx} className="flex flex-col-reverse gap-1">
                {Array.from({ length: clamped }).map((_, rowIdx) => (
                  <span
                    key={rowIdx}
                    className={`h-1.5 w-1.5 rounded-full ${dotClass}`}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

