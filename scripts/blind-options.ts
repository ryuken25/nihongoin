import path from "node:path";

export function blindOutputRoots() {
  return {
    outputRoot: process.env.CONTENT_BLIND_DIR?.trim() || path.join(process.cwd(), ".blind", "set"),
    mapRoot: process.env.CONTENT_BLIND_MAP_DIR?.trim() || path.join(process.cwd(), ".blind", "peta"),
  };
}
