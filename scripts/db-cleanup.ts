import { getDatabase } from "@/server/db/client";
import { cleanupExpiredData } from "@/server/security/retention";

async function main() {
  const database = await getDatabase();
  if (!database) {
    console.log("DATABASE_URL kosong. Pembersihan dilewati.");
    return;
  }
  await cleanupExpiredData(database);
  console.log("Sesi login, kode email, dan batas laju kedaluwarsa sudah dibersihkan.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Pembersihan gagal");
  process.exitCode = 1;
});
