import { getDatabase } from "@/server/db/client";
import { migrateDatabase } from "@/server/db/migrate";

async function main() {
  const database = await getDatabase();
  if (!database) {
    console.log("DATABASE_URL kosong. Migrasi dilewati; app tetap bisa berjalan tanpa database.");
    return;
  }
  const applied = await migrateDatabase(database);
  console.log(applied.length > 0 ? `Migrasi diterapkan: ${applied.join(", ")}` : "Migrasi sudah mutakhir.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Migrasi gagal");
  process.exitCode = 1;
});
