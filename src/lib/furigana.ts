export type FuriganaToken =
  | { type: "text"; value: string }
  | { type: "ruby"; base: string; reading: string };

const RUBY_PATTERN = /\{([^{}|]+)\|([^{}|]+)\}/g;

export function parseFurigana(input: string): FuriganaToken[] {
  const tokens: FuriganaToken[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(RUBY_PATTERN)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      tokens.push({ type: "text", value: input.slice(lastIndex, start) });
    }
    const base = match[1];
    const reading = match[2];
    if (base && reading) {
      tokens.push({ type: "ruby", base, reading });
    }
    lastIndex = start + match[0].length;
  }

  if (lastIndex < input.length) {
    tokens.push({ type: "text", value: input.slice(lastIndex) });
  }

  return tokens;
}

export function isValidFuriganaSyntax(input: string): boolean {
  const tokens = parseFurigana(input);
  return tokens.every((token) => {
    if (token.type === "ruby") {
      return token.base.length > 0 && token.reading.length > 0;
    }
    return !/[{}|]/.test(token.value);
  });
}

export function stripFurigana(input: string): string {
  return parseFurigana(input)
    .map((token) => (token.type === "ruby" ? token.base : token.value))
    .join("");
}

export function getFuriganaReading(input: string): string {
  return parseFurigana(input)
    .map((token) => (token.type === "ruby" ? token.reading : token.value))
    .join("");
}
