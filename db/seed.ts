import "dotenv/config";
import {
  seedDatabase,
  clearSeedAndTransactionData,
  isUsingNeonOrExternalPostgres,
} from "./index";

async function main() {
  const mode = isUsingNeonOrExternalPostgres()
    ? "Neon / External PostgreSQL (DATABASE_URL)"
    : "Local PGlite PostgreSQL Fallback (./.pgdata)";

  const isClear = process.argv.includes("--clear");

  if (isClear) {
    console.log(
      `🧹 Mengosongkan data contoh SI-BMD ALE untuk penggunaan resmi pada [${mode}]...`
    );
    await clearSeedAndTransactionData();
    console.log(
      "✅ Data contoh berhasil dikosongkan! Buku kerja bersih (0 barang) dan siap digunakan secara resmi."
    );
    process.exit(0);
  }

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

