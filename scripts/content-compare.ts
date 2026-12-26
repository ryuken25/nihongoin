import { compareBlindSet } from "../src/content/blind";

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function main(): void {
  const args = process.argv.slice(2);
  const name = option(args, "--name");
  if (!name) throw new Error("Wajib: --name <kelompok>");
  const outputRoot = process.env.CONTENT_BLIND_DIR?.trim() ||
    ".blind/set";
  const apply = args.includes("--apply");
  const writer = option(args, "--writer");
  const checker = option(args, "--checker");
  if (apply && (!writer || !checker)) throw new Error("--apply membutuhkan --writer dan --checker");
  const accept = option(args, "--accept");
  const note = option(args, "--note");
  if (accept && !note?.trim()) throw new Error("--accept membutuhkan --note yang tidak kosong");
  if (!accept && note) throw new Error("--note hanya dipakai bersama --accept");
  const result = compareBlindSet({
    outputRoot,
    name,
    ...(apply ? { apply: { writer: writer!, checker: checker! } } : {}),
    ...(accept ? {
      accept: {
        ids: accept.split(",").map((id) => id.trim()).filter(Boolean),
        note: note!,
      },
    } : {}),
  });
  for (const entry of result.questions) {
    console.log(`${entry.nomor} (${entry.id}): ${entry.status}${entry.reasons.length > 0 ? ` — ${entry.reasons.join("; ")}` : ""}`);
  }
  console.log(`Hasil: ${result.paths.resultFile}`);
  if (result.applied) {
    console.log(`Apply: ${result.applied.appliedQuestionIds.length} soal, ${result.applied.appliedStimulusIds.length} stimulus; ${result.applied.skippedReviewedIds.length} reviewed dilewati.`);
  }
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
