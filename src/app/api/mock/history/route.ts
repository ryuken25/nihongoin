import { apiError, apiJson } from "@/server/api";
import { requireRequestUser } from "@/server/auth/session";
import { requireDatabase } from "@/server/db/client";
import { accountMockHistory } from "@/server/mock/history";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireRequestUser();
    const history = await accountMockHistory(await requireDatabase(), user.id);
    return apiJson({ history });
  } catch (error) {
    return apiError(error, "Riwayat simulasi belum bisa dimuat");
  }
}
