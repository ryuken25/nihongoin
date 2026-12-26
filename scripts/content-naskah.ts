import path from "node:path";

import { writeAudioNaskah } from "../src/content/audio-naskah";

try {
  const output = path.join(process.cwd(), "content", "audio-naskah.json");
  const rows = writeAudioNaskah(path.join(process.cwd(), "content"), output);
  console.log(`${rows.length} segmen ditulis ke ${output}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
