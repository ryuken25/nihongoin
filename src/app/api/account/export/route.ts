import { apiError } from "@/server/api";
import { requireRequestUser } from "@/server/auth/session";
import { requireDatabase } from "@/server/db/client";
import { noStoreHeaders } from "@/server/http";
import { accountExport } from "@/server/progress";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireRequestUser();
    const body = await accountExport(await requireDatabase(), user);
    return new Response(JSON.stringify(body, null, 2), {
      headers: {
        ...noStoreHeaders(),
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="nihongoin-data.json"',
      },
    });
  } catch (error) {
    return apiError(error, "Data belum bisa diunduh");
  }
}
