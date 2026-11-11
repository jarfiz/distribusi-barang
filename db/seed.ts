import "dotenv/config";
import { seedDatabase, isUsingNeonOrExternalPostgres } from "./index";

async function main() {
  const mode = isUsingNeonOrExternalPostgres()
    ? "Neon / External PostgreSQL (DATABASE_URL)"
    : "Local PGlite PostgreSQL Fallback (./.pgdata)";

  console.log(`🌱 Menjalankan seeding database SI-BMD ALE pada [${mode}]...`);
  await seedDatabase(true);
  console.log(
    "✅ Seeding selesai! 18 item Komponen ALE, 1 Faktur Penerimaan (Rp 7.516.000), dan 3 SPPB Pengeluaran berhasil dimasukkan."
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Gagal menjalankan seed:", err);
  process.exit(1);
});

