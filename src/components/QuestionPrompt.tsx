import type { Ref } from "react";

import { Furigana } from "@/components/Furigana";
import type { QuestionInstructionLanguage } from "@/config/question-instructions";
import { cn } from "@/lib/cn";

interface QuestionPromptProps {
  prompt: string;
  instruction?: string | null;
  instructionLanguage?: QuestionInstructionLanguage;
  furigana: boolean;
  as?: "h1" | "h2";
  headingId?: string;
  headingRef?: Ref<HTMLHeadingElement>;
  promptLanguage?: "id" | "ja";
  className?: string;
  headingClassName?: string;
}

export function QuestionPrompt({
  prompt,
  instruction,
  instructionLanguage = "id",
  furigana,
  as: Heading = "h1",
  headingId,
  headingRef,
  promptLanguage = "ja",
  className,
  headingClassName,
}: QuestionPromptProps) {
  return (
    <div className={className}>
      {instruction ? (
        <p lang={instructionLanguage} className="mb-2 text-sm font-medium text-ink/65">
          <Furigana text={instruction} enabled={furigana} />
        </p>
      ) : null}
      <Heading
        ref={headingRef}
        id={headingId}
        lang={promptLanguage}
        tabIndex={Heading === "h1" ? -1 : undefined}
        className={cn(
          "whitespace-pre-line font-display text-xl font-bold leading-9 lg:text-2xl lg:leading-11 focus:outline-none",
          headingClassName,
        )}
      >
        <Furigana text={prompt} enabled={furigana} />
      </Heading>
    </div>
  );
}
