import { cpSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

export default function prepareSingleMockFixture(): void {
  const source = path.join(process.cwd(), "tests", "fixtures", "mock", "n5");
  const targetRoot = path.join(process.cwd(), "test-results", "mock-single");
  rmSync(targetRoot, { recursive: true, force: true });
  mkdirSync(targetRoot, { recursive: true });
  cpSync(source, path.join(targetRoot, "n5"), { recursive: true, force: true });
}
