interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  ariaLabel?: string;
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  label,
  ariaLabel,
  className,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const percent = Math.round((clamped / safeMax) * 100);

  return (
    <div className={className}>
      {label ? (
        <div className="mb-1 flex items-center justify-between gap-3 text-sm text-ink/70">
          <span>{label}</span>
          <span>{percent}%</span>
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-label={ariaLabel ?? label ?? "Progres"}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        className="h-2.5 w-full overflow-hidden rounded-[10px] border border-line bg-surface"
      >
        <div
          className="h-full rounded-[10px] bg-action"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
