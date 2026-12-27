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

/** Satu gerbong untuk satu soal. Gerbong yang diperbaiki punya lubang tiket, yang belum hanya garisnya. */
export function ResultTrain({ cars }: { cars: readonly CarOutcome[] }) {
  if (cars.length === 0) return null;
  const summary = trainSummary(cars);
  return (
    <figure className="w-full min-w-0">
      <div role="img" aria-label={`Kereta hasil sesi. ${summary}.`} className="overflow-hidden border-b-4 border-ink/70 pb-1">
        <div className="train-arrive flex items-end gap-0.5">
          {cars.map((car, index) => (
            <span
              key={index}
              data-car={car}
              className={cn(
                "flex h-9 min-w-0 max-w-16 flex-1 items-center justify-center rounded-sm border-2",
                index === cars.length - 1 && "rounded-tr-2xl",
                car === "missed" ? "border-dashed border-ink/45 bg-transparent" : "border-action bg-action",
              )}
            >
              {car === "right" ? <span className="h-2.5 w-3/5 rounded-[2px] bg-action-contrast" /> : null}
              {car === "fixed" ? <span className="aspect-square h-3 rounded-full bg-paper" /> : null}
            </span>
          ))}
        </div>
      </div>
      <figcaption data-retry-summary className="mt-2 text-sm font-medium text-ink/80">{summary}.</figcaption>
    </figure>
  );
}
