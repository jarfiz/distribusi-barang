import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  PackageCheck,
  Wallet,
  AlertTriangle,
  Building2,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { formatRupiah, formatNumber, formatDateId } from "@/lib/utils";

async function DashboardContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ semester?: string; year?: string }>;
}) {
  const params = await searchParamsPromise;
  const semester = Number(params.semester) === 2 ? 2 : 1;
  const budgetYear = Number(params.year) || 2026;

  const report = await getFullInventoryReport(semester, budgetYear);
  const { metrics, stockSummaries, lowStockItems, incomingRows, outgoingGroups } =
    report;

  return (
    <div className="space-y-6">
      {/* Hero & Global Filter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-200">
              <Sparkles className="h-3.5 w-3.5" />
              Otomatisasi 2 Input Transaksi → 6 Laporan Kedinasan
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Dashboard Penatausahaan Persediaan Komponen ALE
            </h1>
            <p className="text-sm text-slate-600">
              OPD: <span className="font-semibold text-slate-800">BRIDA Provinsi Sumatera Selatan</span> • Semester{" "}
              {semester === 1 ? "I (Satu)" : "II (Dua)"} Tahun Anggaran{" "}
              {budgetYear}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Period Switcher */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-medium">
              <Link
                href={`/?semester=1&year=${budgetYear}`}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  semester === 1
                    ? "bg-white text-blue-700 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Semester I ({budgetYear})
              </Link>
              <Link
                href={`/?semester=2&year=${budgetYear}`}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  semester === 2
                    ? "bg-white text-blue-700 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Semester II ({budgetYear})
              </Link>
            </div>

            <Link
              href="/transaksi/masuk"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-800 transition-colors shadow-xs"
            >
              <ArrowDownToLine className="h-4 w-4" />
              + Input Barang Masuk
            </Link>
            <Link
              href="/transaksi/keluar"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-amber-700 transition-colors shadow-xs"
            >
              <ArrowUpFromLine className="h-4 w-4" />
              + Input Barang Keluar
            </Link>
          </div>
        </div>
      </div>

      {/* 4 Core Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Penerimaan (Masuk)
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <ArrowDownToLine className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {formatRupiah(metrics.totalIncomingValue)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Total fisik masuk:{" "}
            <span className="font-semibold text-slate-700">
              {formatNumber(metrics.totalIncomingQty)} satuan
            </span>{" "}
            ({metrics.totalItemsCount} jenis barang)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Penyaluran (Keluar)
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <ArrowUpFromLine className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {formatRupiah(metrics.totalOutgoingValue)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Tersalurkan:{" "}
            <span className="font-semibold text-slate-700">
              {formatNumber(metrics.totalOutgoingQty)} satuan
            </span>{" "}
            ke {outgoingGroups.length} SPPB unit kerja
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Sisa Stok Tersedia (Fisik)
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <PackageCheck className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {formatNumber(metrics.totalRemainingQty)}{" "}
            <span className="text-base font-medium text-slate-500">Satuan</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.totalRemainingQty === 0
              ? "Seluruh stok awal telah tersalurkan (Sisa 0)"
              : "Tersedia di Gudang Persediaan BRIDA"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Nilai Persediaan Aktif
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
              <Wallet className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {formatRupiah(metrics.totalRemainingValue)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Selisih Neraca Masuk − Keluar (100% Sinkron)
          </p>
        </div>
      </div>

      {/* Real-time Distribution per Work Unit (BRIDA, SSTP, KRS) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-blue-700" />
              Rekapitulasi Penyaluran per Unit Kerja (Triwulan / Semester)
            </h2>
            <p className="text-xs text-slate-500">
              Sinkron otomatis dengan Sheet{" "}
              <span className="font-mono font-semibold text-slate-700">
                Pembagian Brg TW 1
              </span>{" "}
              &{" "}
              <span className="font-mono font-semibold text-slate-700">
                Pengeluaran
              </span>
            </p>
          </div>
          <Link
            href={`/laporan?tab=pembagian&semester=${semester}&year=${budgetYear}`}
            className="text-xs font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Buka Buku Pembagian Barang →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-blue-800">
                1. BRIDA Provinsi Sumsel
              </span>
              <span className="rounded bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                Kantor Induk
              </span>
            </div>
            <div className="mt-2 text-xl font-bold text-slate-900">
              {formatRupiah(metrics.bridaValue)}
            </div>
            <div className="mt-1 text-xs text-slate-600">
              Total barang diterima:{" "}
              <span className="font-semibold">
                {formatNumber(
                  stockSummaries.reduce((s, i) => s + i.qtyBrida, 0)
                )}{" "}
                satuan
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-emerald-800">
                2. UPTB SSTP Sumsel
              </span>
              <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                Science Techno Park
              </span>
            </div>
            <div className="mt-2 text-xl font-bold text-slate-900">
              {formatRupiah(metrics.sstpValue)}
            </div>
            <div className="mt-1 text-xs text-slate-600">
              Total barang diterima:{" "}
              <span className="font-semibold">
                {formatNumber(
                  stockSummaries.reduce((s, i) => s + i.qtySstp, 0)
                )}{" "}
                satuan
              </span>{" "}
              (Lampu LED 12W & 36W)
            </div>
          </div>

          <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-amber-800">
                3. UPTB KRS Sumsel
              </span>
              <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                Kebun Raya Sriwijaya
              </span>
            </div>
            <div className="mt-2 text-xl font-bold text-slate-900">
              {formatRupiah(metrics.krsValue)}
            </div>
            <div className="mt-1 text-xs text-slate-600">
              Total barang diterima:{" "}
              <span className="font-semibold">
                {formatNumber(stockSummaries.reduce((s, i) => s + i.qtyKrs, 0))}{" "}
                satuan
              </span>{" "}
              (Lampu LED 12W & 36W)
            </div>
          </div>
        </div>
      </div>

      {/* Stock Alert + Quick Report Links */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Low Stock Alert */}
        <div className="lg:col-span-1 rounded-2xl border border-amber-200 bg-amber-50/40 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-amber-950 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Peringatan Stok Rendah (≤ 2 Satuan)
              </h3>
              <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                {lowStockItems.length} Item
              </span>
            </div>
            <p className="mt-1 text-xs text-amber-800">
              Item dengan sisa stok fisik ≤ 2 satuan akan diblokir otomatis pada
              form pengeluaran apabila melebihi sisa stok.
            </p>

            <div className="mt-3 max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {lowStockItems.length === 0 ? (
                <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  Seluruh item memiliki stok aman (&gt; 2 satuan).
                </div>
              ) : (
                lowStockItems.map((item) => (
                  <div
                    key={item.itemId}
                    className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs border border-amber-200/70"
                  >
                    <div>
                      <div className="font-semibold text-slate-800">
                        {item.sortOrder}. {item.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Merk: {item.specification} • Masuk: {item.incomingQty} •
                        Keluar: {item.outgoingQty}
                      </div>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 font-bold ${
                        item.remainingQty === 0
                          ? "bg-rose-100 text-rose-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      Sisa: {item.remainingQty} {item.unit}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-amber-200/60">
            <Link
              href="/transaksi/masuk"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
              Tambah Stok Baru (Input Faktur Masuk)
            </Link>
          </div>
        </div>

        {/* 6 Automatic Official Books Shortcut */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  6 Buku Laporan Kedinasan Otomatis (Mirroring Excel)
                </h3>
                <p className="text-xs text-slate-500">
                  Klik salah satu buku di bawah untuk melihat tabel dinas atau
                  unduh seluruh sheet sekaligus.
                </p>
              </div>
              <a
                href={`/api/export/excel?semester=${semester}&year=${budgetYear}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Export 6 Sheet (.xlsx)
              </a>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  tab: "terima",
                  sheet: "Sheet 1: Terima",
                  title: "1. Buku Penerimaan Barang",
                  desc: `${incomingRows.length} baris penerimaan • Faktur & BAST CV. Sativa Jaya`,
                },
                {
                  tab: "pembagian",
                  sheet: "Sheet 2: Pembagian Brg TW 1",
                  title: "2. Buku Pembagian / Penyaluran TW",
                  desc: "Alokasi fisik & Rp ke BRIDA, UPTB SSTP, dan UPTB KRS",
                },
                {
                  tab: "pengeluaran",
                  sheet: "Sheet 3: Pengeluaran 1 & 3",
                  title: "3. Buku Pengeluaran Barang",
                  desc: `${outgoingGroups.length} dokumen SPPB penyaluran unit kerja`,
                },
                {
                  tab: "kartu-barang",
                  sheet: "Sheet 4: Kartu Brg",
                  title: "4. Kartu Barang (Mutasi Fisik)",
                  desc: "Riwayat keluar-masuk fisik & sisa stok per item",
                },
                {
                  tab: "kartu-persediaan",
                  sheet: "Sheet 5: Kartu Sedia Brg",
                  title: "5. Kartu Persediaan Barang (Rupiah)",
                  desc: "Mutasi fisik & nilai Rupiah (Bertambah, Berkurang, Sisa)",
                },
                {
                  tab: "pakai-habis",
                  sheet: "Sheet 6: Bk Brg Pk Hbs",
                  title: "6. Buku Barang Pakai Habis",
                  desc: "Tabel gabungan Penerimaan & Pengeluaran berdampingan",
                },
              ].map((b) => (
                <Link
                  key={b.tab}
                  href={`/laporan?tab=${b.tab}&semester=${semester}&year=${budgetYear}`}
                  className="group rounded-xl border border-slate-200 p-3.5 hover:border-blue-400 hover:bg-blue-50/30 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 group-hover:text-blue-700">
                      {b.title}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600 group-hover:bg-blue-100 group-hover:text-blue-800">
                      {b.sheet}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{b.desc}</p>
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Dokumen Terakhir:{" "}
              <strong className="text-slate-700">
                BAST 61/BA/STP/BRIDA/2026 ({formatDateId("2026-03-12")})
              </strong>
            </span>
            <Link
              href="/laporan"
              className="font-semibold text-blue-700 hover:underline"
            >
              Lihat Semua Laporan Lengkap →
            </Link>
          </div>
        </div>
      </div>

      {/* Live Master Stock Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Daftar Posisi Stok & Mutasi 18 Komponen ALE (Real-Time)
            </h2>
            <p className="text-xs text-slate-500">
              Perhitungan otomatis dari seluruh transaksi Faktur Masuk & SPPB
              Keluar
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 font-semibold">
                <th className="py-2.5 px-3 text-center w-10">No</th>
                <th className="py-2.5 px-3">Nama Barang</th>
                <th className="py-2.5 px-3">Merek / Ukuran</th>
                <th className="py-2.5 px-3 text-center">Satuan</th>
                <th className="py-2.5 px-3 text-right">Harga Satuan</th>
                <th className="py-2.5 px-3 text-center bg-blue-50/60">Masuk</th>
                <th className="py-2.5 px-3 text-center bg-amber-50/60">
                  BRIDA
                </th>
                <th className="py-2.5 px-3 text-center bg-amber-50/60">SSTP</th>
                <th className="py-2.5 px-3 text-center bg-amber-50/60">KRS</th>
                <th className="py-2.5 px-3 text-center bg-amber-100/60">
                  Total Keluar
                </th>
                <th className="py-2.5 px-3 text-center bg-emerald-50/60">
                  Sisa Stok
                </th>
                <th className="py-2.5 px-3 text-right">Total Nilai Masuk</th>
                <th className="py-2.5 px-3 text-right">Nilai Sisa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {stockSummaries.map((item) => (
                <tr key={item.itemId} className="hover:bg-slate-50/80">
                  <td className="py-2 px-3 text-center font-medium text-slate-500">
                    {item.sortOrder}
                  </td>
                  <td className="py-2 px-3 font-semibold text-slate-900">
                    {item.name}
                  </td>
                  <td className="py-2 px-3 text-slate-600">
                    {item.specification}
                  </td>
                  <td className="py-2 px-3 text-center text-slate-600">
                    {item.unit}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-slate-700">
                    {formatRupiah(item.unitPrice, false)}
                  </td>
                  <td className="py-2 px-3 text-center font-semibold text-blue-700 bg-blue-50/20">
                    {item.incomingQty}
                  </td>
                  <td className="py-2 px-3 text-center text-slate-700 bg-amber-50/20">
                    {item.qtyBrida}
                  </td>
                  <td className="py-2 px-3 text-center text-slate-700 bg-amber-50/20">
                    {item.qtySstp}
                  </td>
                  <td className="py-2 px-3 text-center text-slate-700 bg-amber-50/20">
                    {item.qtyKrs}
                  </td>
                  <td className="py-2 px-3 text-center font-semibold text-amber-800 bg-amber-50/40">
                    {item.outgoingQty}
                  </td>
                  <td className="py-2 px-3 text-center bg-emerald-50/20">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold ${
                        item.remainingQty > item.minimumStock
                          ? "bg-emerald-100 text-emerald-800"
                          : item.remainingQty > 0
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.remainingQty}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-medium text-slate-900">
                    {formatRupiah(item.incomingValue, false)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-medium text-emerald-700">
                    {formatRupiah(item.remainingValue, false)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-900 text-white font-bold text-xs">
                <td colSpan={5} className="py-3 px-3 text-right uppercase">
                  Jumlah Total Keseluruhan
                </td>
                <td className="py-3 px-3 text-center">
                  {formatNumber(metrics.totalIncomingQty)}
                </td>
                <td className="py-3 px-3 text-center">
                  {formatNumber(
                    stockSummaries.reduce((s, i) => s + i.qtyBrida, 0)
                  )}
                </td>
                <td className="py-3 px-3 text-center">
                  {formatNumber(
                    stockSummaries.reduce((s, i) => s + i.qtySstp, 0)
                  )}
                </td>
                <td className="py-3 px-3 text-center">
                  {formatNumber(
                    stockSummaries.reduce((s, i) => s + i.qtyKrs, 0)
                  )}
                </td>
                <td className="py-3 px-3 text-center">
                  {formatNumber(metrics.totalOutgoingQty)}
                </td>
                <td className="py-3 px-3 text-center">
                  {formatNumber(metrics.totalRemainingQty)}
                </td>
                <td className="py-3 px-3 text-right font-mono">
                  {formatRupiah(metrics.totalIncomingValue)}
                </td>
                <td className="py-3 px-3 text-right font-mono">
                  {formatRupiah(metrics.totalRemainingValue)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string; year?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat ringkasan data persediaan Komponen ALE BRIDA Provinsi Sumatera
          Selatan...
        </div>
      }
    >
      <DashboardContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
