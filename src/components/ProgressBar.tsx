import { TrainMark } from "@/components/LinePicker";
import { cn } from "@/lib/cn";

interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  ariaLabel?: string;
  className?: string;
}

/** Kereta yang berjalan menuju stasiun tujuan. Sampai di ujung berarti selesai. */
export function ProgressBar({
  value,
  max = 100,
  label,
  ariaLabel,
  className,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const ratio = clamped / safeMax;
  // Lebar kereta 2.5rem dan stasiun tujuan 1.75rem tidak ikut jadi jarak tempuh.
  const position = `calc((100% - 4.25rem) * ${ratio})`;

  return (
    <div className={className}>
      {label ? <p className="mb-1 text-sm text-ink/75">{label}</p> : null}
      <div
        role="progressbar"
        aria-label={ariaLabel ?? label ?? "Progres"}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        className="relative h-11 w-full"
      >
        <span aria-hidden className="absolute bottom-2 left-0 right-3 h-2.5 bg-line" />
        <span aria-hidden className="absolute bottom-2 left-0 h-2.5 bg-action" style={{ width: position }} />
        <span aria-hidden className={cn("absolute bottom-0 right-0 h-7 w-7 rounded-full border-[5px]", ratio === 1 ? "border-action bg-action" : "border-action bg-surface")} />
        <span aria-hidden className="absolute bottom-2 h-2.5 w-10 bg-action" style={{ left: position }} />
        <span aria-hidden className="absolute bottom-4 text-action" style={{ left: position }}><TrainMark className="block h-7 w-10" /></span>
      </div>
    </div>
  );
}
