import path from "node:path";

import { generateBlindSet } from "../src/content/blind";
import { blindOutputRoots } from "./blind-options";

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function main(): void {
  const args = process.argv.slice(2);
  const name = option(args, "--name");
  if (!name) throw new Error("Wajib: --name <kelompok>");
  const file = option(args, "--file");
  const ids = option(args, "--ids");
  const { outputRoot, mapRoot } = blindOutputRoots();
  const result = generateBlindSet({
    contentRoot: path.join(process.cwd(), "content"),
    outputRoot,
    mapRoot,
    name,
    ...(file ? { file: path.resolve(file) } : {}),
    ...(ids ? { ids: ids.split(",").map((id) => id.trim()).filter(Boolean) } : {}),
  });
  console.log(`${result.count} soal ditulis ke ${result.questionsFile}`);
  console.log(`Petunjuk: ${result.instructionsFile}`);
  console.log(`Peta terpisah: ${result.mapFile}`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
