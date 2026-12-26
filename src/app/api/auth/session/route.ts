import { getDatabase } from "@/server/db/client";
import { apiJson } from "@/server/api";
import { authCapabilities } from "@/server/auth/config";
import { readRequestUser } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const database = await getDatabase();
  const user = await readRequestUser();
  return apiJson({ user, capabilities: authCapabilities(Boolean(database)) });
}
