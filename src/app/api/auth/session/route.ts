import { getDatabase } from "@/server/db/client";
import { apiJson } from "@/server/api";
import { authCapabilities } from "@/server/auth/config";
import { currentSessionToken, readRequestUser, setAuthCookie } from "@/server/auth/session";
import { renewSession, toPublicUser } from "@/server/auth/accounts";

export const dynamic = "force-dynamic";

export async function GET() {
  const database = await getDatabase();
  const user = await readRequestUser();
  const response = apiJson({ user: user ? toPublicUser(user) : null, capabilities: authCapabilities(Boolean(database)) });
  const token = await currentSessionToken();
  if (database && user && token && await renewSession(database, token)) setAuthCookie(response, token);
  return response;
}
