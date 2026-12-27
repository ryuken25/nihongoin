import { cn } from "@/lib/cn";
import { stripFurigana } from "@/lib/furigana";

interface GenkouyoushiProps {
  text: string;
  className?: string;
}

export function Genkouyoushi({ text, className }: GenkouyoushiProps) {
  const plainText = stripFurigana(text);
  const letters = Array.from(plainText);

  return (
    <div
      data-genkouyoushi
      role="img"
      aria-label={plainText}
      className={cn("inline-flex w-fit gap-1", className)}
    >
      {letters.map((letter, index) => (
        <span
          key={`${letter}-${index}`}
          aria-hidden="true"
          className="flex aspect-square w-[1.25em] shrink-0 items-center justify-center rounded-lg border-2 border-line bg-surface font-display text-2xl leading-none"
        >
          {letter}
        </span>
      ))}
    </div>
  );
}
