import { cn } from "@/lib/cn";

export type CarOutcome = "right" | "fixed" | "missed";

const carNames: Record<CarOutcome, string> = {
  right: "benar langsung",
  fixed: "diperbaiki",
  missed: "perlu diulang",
};

export function trainSummary(cars: readonly CarOutcome[]): string {
  return (Object.keys(carNames) as CarOutcome[])
    .map((outcome) => ({ outcome, total: cars.filter((car) => car === outcome).length }))
    .filter((item) => item.total > 0)
    .map((item) => `${item.total} ${carNames[item.outcome]}`)
    .join(", ");
}

/** Deretan gerbong saja, tanpa keterangan. */
export function TrainCars({ cars, label }: { cars: readonly CarOutcome[]; label?: string }) {
  if (cars.length === 0) return null;
  return (
    <div role="img" aria-label={label ?? `Kereta hasil sesi. ${trainSummary(cars)}.`} className="w-full overflow-hidden border-b-[6px] border-ink/70 pb-1">
      <div className="train-arrive flex items-end gap-0.5">
        {cars.map((car, index) => (
          <span
            key={index}
            data-car={car}
            className={cn(
              "flex h-11 min-w-0 max-w-20 flex-1 items-start justify-center rounded-sm border-2 pt-2",
              index === cars.length - 1 && "rounded-tr-3xl",
              car === "missed" ? "border-dashed border-ink/50 bg-transparent" : "border-action bg-action",
            )}
          >
            {car === "right" ? <span className="flex w-3/5 gap-1"><span className="h-3 flex-1 rounded-[2px] bg-action-contrast" /><span className="h-3 flex-1 rounded-[2px] bg-action-contrast" /></span> : null}
            {car === "fixed" ? <span className="aspect-square h-3.5 rounded-full bg-paper" /> : null}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Satu gerbong untuk satu soal. Gerbong yang diperbaiki punya lubang tiket, yang belum hanya garisnya. */
export function ResultTrain({ cars }: { cars: readonly CarOutcome[] }) {
  if (cars.length === 0) return null;
  return (
    <figure className="w-full min-w-0">
      <TrainCars cars={cars} />
      <figcaption data-retry-summary className="mt-2 text-sm text-ink/80">{trainSummary(cars)}.</figcaption>
    </figure>
  );
}
