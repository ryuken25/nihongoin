import { Fragment, type ReactNode } from "react";

import { parseFurigana, type FuriganaToken } from "@/lib/furigana";
import { cn } from "@/lib/cn";

interface FuriganaProps {
  text: string;
  enabled?: boolean;
  className?: string;
}

function renderTokens(tokens: FuriganaToken[], enabled: boolean): ReactNode {
  return tokens.map((token, index) => {
    if (token.type === "text") {
      return <Fragment key={index}>{token.value}</Fragment>;
    }

    if (token.type === "target") {
      return (
        <span
          key={index}
          role="mark"
          data-tested-word
          className="underline decoration-2 underline-offset-4"
        >
          {renderTokens(parseFurigana(token.value), enabled)}
        </span>
      );
    }

    if (!enabled) {
      return <Fragment key={index}>{token.base}</Fragment>;
    }

    return (
      <ruby key={index}>
        {token.base}
        <rp>(</rp>
        <rt className="text-[0.55em] font-normal text-ink/70">
          {token.reading}
        </rt>
        <rp>)</rp>
      </ruby>
    );
  });
}

export function Furigana({ text, enabled = true, className }: FuriganaProps) {
  const tokens = parseFurigana(text);

  return (
    <span lang="ja" className={cn("break-words", className)}>
      {renderTokens(tokens, enabled)}
    </span>
  );
}
