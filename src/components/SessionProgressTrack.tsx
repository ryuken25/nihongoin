import { cn } from "@/lib/cn";

interface SessionProgressTrackProps {
  value: number;
  max: number;
  currentIndex: number;
  label: string;
  meta?: string;
  ariaLabel?: string;
  className?: string;
  /** Hasil tiap soal yang sudah dijawab. Titik soal yang meleset dibiarkan kosong. */
  outcomes?: ReadonlyArray<boolean | undefined>;
}

/** Jalur kereta sesi: satu titik stasiun per soal, atau satu penanda kalau soal lebih dari 12. */
export function SessionProgressTrack({
  value,
  max,
  currentIndex,
  label,
  meta,
  ariaLabel = "Progres sesi latihan",
  className,
  outcomes,
}: SessionProgressTrackProps) {
  const safeMax = max > 0 ? max : 1;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const currentStation = Math.min(Math.max(currentIndex, 0), safeMax - 1);
  const stations = Array.from({ length: safeMax }, (_, index) => index);
  const markerRatio = safeMax <= 1 ? 0.5 : Math.min(Math.max(clamped / safeMax, 0), 1);

  const doneRatio = safeMax > 12 ? markerRatio : safeMax <= 1 ? 0 : currentStation / (safeMax - 1);

  return (
    <div className={cn("min-w-0", className)}>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm text-ink/75">
        <span className="font-medium">{label}</span>
        {meta ? <span className="min-w-0 break-words text-right font-medium text-action">{meta}</span> : null}
      </div>
      <div
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        className="relative flex h-8 items-center px-2.5"
      >
        <span aria-hidden className="absolute left-2.5 right-2.5 top-1/2 h-1 -translate-y-1/2 rounded-full bg-line" />
        <span aria-hidden data-track-done className="absolute left-2.5 right-2.5 top-1/2 h-1 origin-left -translate-y-1/2 rounded-full bg-action" style={{ scale: `${doneRatio} 1` }} />
        {safeMax <= 12 ? (
          <ol aria-hidden className={safeMax === 1 ? "relative z-10 flex w-full items-center justify-center" : "relative z-10 flex w-full items-center justify-between"}>
            {stations.map((index) => {
              const current = index === currentStation;
              const passed = index < currentStation || index < clamped;
              return (
                <li key={index} className="flex items-center justify-center">
                  <span
                    data-station-dot={index}
                    data-station-current={current ? "true" : undefined}
                    data-station-missed={passed && outcomes?.[index] === false ? "true" : undefined}
                    data-station-passed={passed ? "true" : undefined}
                    className={cn(
                      "flex items-center justify-center rounded-full border-2",
                      !current && passed && outcomes?.[index] === false ? "border-wrong" : current || passed ? "border-action" : "border-line",
                      current
                        ? "h-5 w-5 bg-action"
                        : passed
                          ? outcomes?.[index] === false
                            ? "h-3 w-3 bg-paper"
                            : "h-3 w-3 bg-action"
                          : "h-3 w-3 bg-paper",
                    )}
                  >
                    {current ? <span className="h-1.5 w-1.5 rounded-full bg-paper" /> : null}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          <span
            aria-hidden
            data-station-marker
            className="absolute top-1/2 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-action bg-action"
            style={{ left: `calc(0.625rem + (100% - 1.25rem) * ${markerRatio})` }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-paper" />
          </span>
        )}
      </div>
    </div>
  );
}
