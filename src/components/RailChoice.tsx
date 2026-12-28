import { cn } from "@/lib/cn";

/** Pilihan angka yang berurutan, digambar sebagai pemberhentian di satu jalur. Rel terisi sampai angka pilihanmu. */
export function RailChoice({ values, value, unit, onChange, className }: {
  values: readonly number[];
  value: number | null;
  unit: string;
  onChange: (value: number) => void;
  className?: string;
}) {
  const chosen = value === null ? -1 : values.indexOf(value);
  return (
    <div className={cn("flex", className)}>
      {values.map((item, index) => (
        <button
          key={item}
          type="button"
          aria-pressed={item === value}
          onClick={() => onChange(item)}
          className="group relative flex min-h-20 min-w-0 flex-1 flex-col items-center gap-1 rounded-md pt-1 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action"
        >
          {index > 0 ? <span aria-hidden className={cn("absolute left-0 right-1/2 top-6 h-2.5", index <= chosen ? "bg-action" : "bg-line")} /> : null}
          {index < values.length - 1 ? <span aria-hidden className={cn("absolute left-1/2 right-0 top-6 h-2.5", index < chosen ? "bg-action" : "bg-line")} /> : null}
          <span className={cn("relative flex h-12 w-12 items-center justify-center rounded-full border-[5px] font-display text-lg font-extrabold leading-none tabular-nums transition-transform duration-100 group-active:scale-95", item === value ? "border-action bg-action text-action-contrast" : index < chosen ? "border-action bg-surface text-ink" : "border-line bg-surface text-ink group-hover:border-action")}>{item}</span>{" "}
          <span className={cn("text-sm", item === value ? "font-bold text-action" : "text-ink/75")}>{unit}</span>
        </button>
      ))}
    </div>
  );
}
