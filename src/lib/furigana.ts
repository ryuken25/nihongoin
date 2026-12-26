export type FuriganaToken =
  | { type: "text"; value: string }
  | { type: "ruby"; base: string; reading: string }
  | { type: "target"; value: string };

const RUBY_PATTERN = /\{([^{}|]+)\|([^{}|]+)\}/g;
const TARGET_PATTERN = /\[\[([^\[\]]+)\]\]/g;

function parseRuby(input: string): FuriganaToken[] {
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

export function parseFurigana(input: string): FuriganaToken[] {
  const tokens: FuriganaToken[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(TARGET_PATTERN)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      tokens.push(...parseRuby(input.slice(lastIndex, start)));
    }
    const value = match[1];
    if (value) {
      tokens.push({ type: "target", value });
    }
    lastIndex = start + match[0].length;
  }

  if (lastIndex < input.length) {
    tokens.push(...parseRuby(input.slice(lastIndex)));
  }

  return tokens;
}

export function isValidFuriganaSyntax(input: string): boolean {
  const tokens = parseFurigana(input);
  return tokens.every((token) => {
    if (token.type === "target") {
      return token.value.trim().length > 0 && isValidFuriganaSyntax(token.value);
    }
    if (token.type === "ruby") {
      return token.base.length > 0 && token.reading.length > 0;
    }
    return !/[{}|]|\[\[|\]\]/.test(token.value);
  });
}

export function stripFurigana(input: string): string {
  return parseFurigana(input)
    .map((token) => {
      if (token.type === "ruby") return token.base;
      if (token.type === "target") return stripFurigana(token.value);
      return token.value;
    })
    .join("");
}

export function getFuriganaReading(input: string): string {
  return parseFurigana(input)
    .map((token) => {
      if (token.type === "ruby") return token.reading;
      if (token.type === "target") return getFuriganaReading(token.value);
      return token.value;
    })
    .join("");
}

export function getMarkedWords(input: string): string[] {
  return parseFurigana(input)
    .filter((token) => token.type === "target")
    .map((token) => stripFurigana(token.value));
}
