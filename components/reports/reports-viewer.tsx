"use client";

import { useState } from "react";
import {
  FileSpreadsheet,
  Download,
  Printer,
  Filter,
  Layers,
} from "lucide-react";
import type { FullInventoryReport } from "@/lib/services/inventory";
import { formatDateId, formatRupiah, formatNumber } from "@/lib/utils";

const REPORT_TABS = [
  {
    id: "terima",
    label: "1. Buku Penerimaan",
    sheetName: "Terima",
  },
  {
    id: "pembagian",
    label: "2. Pembagian Brg TW",
    sheetName: "Pembagian Brg TW 1",
  },
  {
    id: "pengeluaran",
    label: "3. Buku Pengeluaran",
    sheetName: "Pengeluaran 1 & 3",
  },
  {
    id: "kartu-barang",
    label: "4. Kartu Barang",
    sheetName: "Kartu Brg",
  },
  {
    id: "kartu-persediaan",
    label: "5. Kartu Persediaan",
    sheetName: "Kartu Sedia Brg",
  },
  {
    id: "pakai-habis",
    label: "6. Buku Pakai Habis",
    sheetName: "Bk Brg Pk Hbs",
  },
] as const;

export type ReportTabId = (typeof REPORT_TABS)[number]["id"];

export function ReportsViewer({
  report,
  initialTab = "terima",
}: {
  report: FullInventoryReport;
  initialTab?: string;
}) {
  const validInitial = REPORT_TABS.some((t) => t.id === initialTab)
    ? (initialTab as ReportTabId)
    : "terima";

  const [activeTab, setActiveTab] = useState<ReportTabId>(validInitial);
  const [selectedItemId, setSelectedItemId] = useState<string>("ALL");
  const [hideZeroOutgoing, setHideZeroOutgoing] = useState<boolean>(false);

  const semesterRoman = report.semester === 2 ? "II" : "I";

  const filteredMutations =
    selectedItemId === "ALL"
      ? report.allItemMutations
      : report.allItemMutations.filter((m) => m.itemId === selectedItemId);

  const filteredStockSummaries =
    selectedItemId === "ALL"
      ? report.stockSummaries
      : report.stockSummaries.filter((s) => s.itemId === selectedItemId);

  return (
    <div className="space-y-5">
      {/* Top Action Bar & Tab Navigation */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-emerald-700" />6 Buku
              Laporan Kedinasan Otomatis (Format BPKAD / BMD)
            </h1>
            <p className="text-xs text-slate-500">
              Seluruh tabel di bawah ini disusun otomatis dari 2 pintu transaksi
              dan 100% sinkron dengan file ekspor Excel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Cetak Halaman Ini
            </button>
            <a
              href={`/api/export/excel?semester=${report.semester}&year=${report.budgetYear}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-emerald-700 transition-colors"
            >
              <Download className="h-4 w-4" />
              Unduh Workbook Lengkap 6 Sheet (.xlsx)
            </a>
          </div>
        </div>

        {/* 6 Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-t border-slate-100 pt-3">
          {REPORT_TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex flex-col items-start rounded-xl px-3.5 py-2 text-left transition-all cursor-pointer shrink-0 border ${
                  active
                    ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <span className="text-xs font-bold">{t.label}</span>
                <span
                  className={`text-[10px] font-mono ${
                    active ? "text-emerald-300" : "text-slate-500"
                  }`}
                >
                  Sheet: {t.sheetName}
                </span>
              </button>
            );
          })}
        </div>

        {/* Contextual Filter Bar for Kartu Barang / Kartu Persediaan / Pengeluaran */}
        {(activeTab === "kartu-barang" || activeTab === "kartu-persediaan") && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 border border-slate-200">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Filter className="h-4 w-4 text-blue-600" />
              Filter Nama Barang (Kartu Kendali):
            </div>
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
            >
              <option value="ALL">
                Tampilkan Semua Barang ({report.stockSummaries.length} Item
                Sekaligus - Format Buku Excel)
              </option>
              {report.stockSummaries.map((item) => (
                <option key={item.itemId} value={item.itemId}>
                  {item.sortOrder}. {item.name} ({item.specification}) — Sisa:{" "}
                  {item.remainingQty} {item.unit}
                </option>
              ))}
            </select>
          </div>
        )}

        {activeTab === "pengeluaran" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 border border-slate-200">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Layers className="h-4 w-4 text-amber-600" />
              Mode Tampilan Baris Buku Pengeluaran:
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hideZeroOutgoing}
                onChange={(e) => setHideZeroOutgoing(e.target.checked)}
                className="rounded border-slate-300"
              />
              Sembunyikan baris barang dengan Kuantitas = 0 pada tiap Unit Kerja
            </label>
          </div>
        )}
      </div>

      {/* Spreadsheet Paper Container */}
      <div className="rounded-2xl border border-slate-300 bg-white p-5 sm:p-8 shadow-xs overflow-hidden">
        {/* Official Kop Dinas */}
        <div className="mb-6 space-y-4">
          <div className="text-xs font-semibold text-slate-800 space-y-0.5 font-mono">
            <div className="flex">
              <span className="w-28">OPD</span>
              <span>: BRIDA Provinsi Sumatera Selatan</span>
            </div>
            <div className="flex">
              <span className="w-28">KOTA</span>
              <span>: Palembang</span>
            </div>
            <div className="flex">
              <span className="w-28">PROVINSI</span>
              <span>: Sumatera Selatan</span>
            </div>
            {(activeTab === "kartu-barang" ||
              activeTab === "kartu-persediaan") && (
              <>
                <div className="flex">
                  <span className="w-28">GUDANG</span>
                  <span>: BRIDA Provinsi Sumatera Selatan</span>
                </div>
                <div className="flex">
                  <span className="w-28">SATUAN UKURAN</span>
                  <span>: Buah, set, meter, batang, bungkus, kotak</span>
                </div>
              </>
            )}
          </div>

          <div className="text-center border-b-2 border-slate-900 pb-3">
            <h2 className="text-base sm:text-lg font-extrabold tracking-wide text-slate-900 uppercase">
              {activeTab === "terima" && "BUKU PENERIMAAN BARANG"}
              {activeTab === "pembagian" &&
                "BUKU PENYALURAN / PEMBAGIAN BARANG PER UNIT KERJA"}
              {activeTab === "pengeluaran" && "BUKU PENGELUARAN BARANG"}
              {activeTab === "kartu-barang" && "KARTU BARANG"}
              {activeTab === "kartu-persediaan" && "KARTU PERSEDIAAN BARANG"}
              {activeTab === "pakai-habis" && "BUKU BARANG PAKAI HABIS"}
            </h2>
            <p className="text-xs sm:text-sm font-bold text-slate-700 uppercase">
              {report.category.name.toUpperCase()} SEMESTER {semesterRoman}{" "}
              TAHUN {report.budgetYear}
            </p>
          </div>
        </div>

        {/* TAB 1: BUKU PENERIMAAN BARANG (Sheet: Terima) */}
        {activeTab === "terima" && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-800 text-[11px]">
              <thead>
                <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1.5">
                    No
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1.5">
                    TANGGAL
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1.5">
                    DARI
                  </th>
                  <th colSpan={2} className="border border-slate-800 px-2 py-1">
                    DOKUMEN FAKTUR
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1.5">
                    NAMA BARANG
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1.5">
                    KUANTITAS
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1.5">
                    SATUAN UKURAN
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1.5">
                    HARGA SATUAN (Rp.)
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1.5">
                    JUMLAH HARGA (Rp.)
                  </th>
                  <th colSpan={2} className="border border-slate-800 px-2 py-1">
                    BUKTI PENERIMAAN
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1.5">
                    KET
                  </th>
                </tr>
                <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    NOMOR
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    TANGGAL
                  </th>
                  <th colSpan={2} className="border border-slate-800 px-2 py-1">
                    BAST PEKERJAAN
                  </th>
                </tr>
                <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                  <th className="border border-slate-800 px-2 py-1">TANGGAL</th>
                  <th className="border border-slate-800 px-2 py-1">NOMOR</th>
                </tr>
                <tr className="bg-slate-100 text-slate-600 font-semibold text-center text-[10px]">
                  {Array.from({ length: 13 }, (_, i) => (
                    <th key={i} className="border border-slate-800 py-0.5">
                      {i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.incomingRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="border border-slate-800 px-2 py-1 text-center">
                      {row.no}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center whitespace-nowrap">
                      {row.isFirstInReceipt
                        ? formatDateId(row.receiptDate)
                        : ""}
                    </td>
                    <td className="border border-slate-800 px-2 py-1">
                      {row.isFirstInReceipt ? row.vendorName : ""}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 font-mono">
                      {row.isFirstInReceipt ? row.invoiceNo : ""}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center whitespace-nowrap">
                      {row.isFirstInReceipt
                        ? formatDateId(row.invoiceDate)
                        : ""}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 font-medium text-slate-900">
                      {row.itemName}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center font-semibold">
                      {row.quantity}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center">
                      {row.unit}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono">
                      {formatRupiah(row.unitPrice, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono font-semibold">
                      {formatRupiah(row.totalPrice, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center whitespace-nowrap">
                      {row.isFirstInReceipt ? formatDateId(row.bastDate) : ""}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 font-mono">
                      {row.isFirstInReceipt ? row.bastNo : ""}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-slate-600">
                      {row.isFirstInReceipt ? row.notes ?? "" : ""}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-200 font-bold text-slate-900">
                  <td
                    colSpan={6}
                    className="border border-slate-800 px-3 py-2 text-center uppercase"
                  >
                    Jumlah Total
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-center">
                    {formatNumber(report.metrics.totalIncomingQty)}
                  </td>
                  <td className="border border-slate-800 px-2 py-2" />
                  <td className="border border-slate-800 px-2 py-2" />
                  <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                    {formatRupiah(report.metrics.totalIncomingValue, false)}
                  </td>
                  <td colSpan={3} className="border border-slate-800" />
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: PEMBAGIAN BARANG TRIWULAN (Sheet: Pembagian Brg TW 1) */}
        {activeTab === "pembagian" && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-800 text-[11px]">
              <thead>
                <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    No
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    NAMA BARANG
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    KUANTITAS MASUK
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    SATUAN UKURAN
                  </th>
                  <th
                    colSpan={3}
                    className="border border-slate-800 px-2 py-1 bg-amber-100/70"
                  >
                    PENYALURAN FISIK PER UNIT KERJA
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    TOTAL BRG KELUAR
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-800 px-2 py-1.5 bg-emerald-100/70"
                  >
                    SISA STOK
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    HARGA SATUAN (Rp.)
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    JUMLAH HARGA MASUK (Rp.)
                  </th>
                  <th
                    colSpan={3}
                    className="border border-slate-800 px-2 py-1 bg-blue-100/70"
                  >
                    NILAI PENYALURAN PER UNIT (Rp.)
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    SISA NILAI (Rp.)
                  </th>
                </tr>
                <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                  <th className="border border-slate-800 px-2 py-1 bg-amber-50">
                    BRIDA Prov. Sumsel
                  </th>
                  <th className="border border-slate-800 px-2 py-1 bg-amber-50">
                    UPTB SSTP Sumsel
                  </th>
                  <th className="border border-slate-800 px-2 py-1 bg-amber-50">
                    UPTB KRS Sumsel
                  </th>
                  <th className="border border-slate-800 px-2 py-1 bg-blue-50">
                    BRIDA Prov. Sumsel
                  </th>
                  <th className="border border-slate-800 px-2 py-1 bg-blue-50">
                    UPTB SSTP Sumsel
                  </th>
                  <th className="border border-slate-800 px-2 py-1 bg-blue-50">
                    UPTB KRS Sumsel
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.stockSummaries.map((item) => (
                  <tr key={item.itemId} className="hover:bg-slate-50">
                    <td className="border border-slate-800 px-2 py-1 text-center">
                      {item.sortOrder}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 font-medium text-slate-900">
                      {item.name}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center font-semibold">
                      {item.incomingQty}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center">
                      {item.unit}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center bg-amber-50/20">
                      {item.qtyBrida}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center bg-amber-50/20">
                      {item.qtySstp}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center bg-amber-50/20">
                      {item.qtyKrs}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center font-semibold">
                      {item.outgoingQty}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center font-bold bg-emerald-50/30">
                      {item.remainingQty}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono">
                      {formatRupiah(item.unitPrice, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono font-semibold">
                      {formatRupiah(item.incomingValue, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono bg-blue-50/20">
                      {formatRupiah(item.valBrida, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono bg-blue-50/20">
                      {formatRupiah(item.valSstp, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono bg-blue-50/20">
                      {formatRupiah(item.valKrs, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono font-bold">
                      {formatRupiah(item.remainingValue, false)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-200 font-bold text-slate-900">
                  <td
                    colSpan={2}
                    className="border border-slate-800 px-3 py-2 text-center uppercase"
                  >
                    Jumlah Total
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-center">
                    {formatNumber(report.metrics.totalIncomingQty)}
                  </td>
                  <td className="border border-slate-800 px-2 py-2" />
                  <td className="border border-slate-800 px-2 py-2 text-center">
                    {formatNumber(
                      report.stockSummaries.reduce((s, i) => s + i.qtyBrida, 0)
                    )}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-center">
                    {formatNumber(
                      report.stockSummaries.reduce((s, i) => s + i.qtySstp, 0)
                    )}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-center">
                    {formatNumber(
                      report.stockSummaries.reduce((s, i) => s + i.qtyKrs, 0)
                    )}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-center">
                    {formatNumber(report.metrics.totalOutgoingQty)}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-center">
                    {formatNumber(report.metrics.totalRemainingQty)}
                  </td>
                  <td className="border border-slate-800 px-2 py-2" />
                  <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                    {formatRupiah(report.metrics.totalIncomingValue, false)}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                    {formatRupiah(report.metrics.bridaValue, false)}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                    {formatRupiah(report.metrics.sstpValue, false)}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                    {formatRupiah(report.metrics.krsValue, false)}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                    {formatRupiah(report.metrics.totalRemainingValue, false)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: BUKU PENGELUARAN BARANG (Sheet: Pengeluaran 1 & 3) */}
        {activeTab === "pengeluaran" && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-800 text-[11px]">
              <thead>
                <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                  <th className="border border-slate-800 px-2 py-1.5">NO</th>
                  <th className="border border-slate-800 px-2 py-1.5">
                    TANGGAL / NO. SPPB
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5">
                    NO URUT
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5">
                    NAMA BARANG
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5">
                    KUANTITAS
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5">
                    SATUAN UKURAN
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5">
                    HARGA SATUAN (Rp.)
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5">
                    JUMLAH HARGA (Rp.)
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5">
                    UNTUK BAGIAN (UNIT KERJA)
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5">
                    TANGGAL PENYERAHAN
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5">KET</th>
                </tr>
                <tr className="bg-slate-100 text-slate-600 font-semibold text-center text-[10px]">
                  {Array.from({ length: 11 }, (_, i) => (
                    <th key={i} className="border border-slate-800 py-0.5">
                      {i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.outgoingGroups.map((group, gIdx) => {
                  const visibleRows = hideZeroOutgoing
                    ? group.rows.filter((r) => r.quantity > 0)
                    : group.rows;

                  return visibleRows.map((row, rIdx) => (
                    <tr
                      key={`${group.shipmentId}-${row.itemId}`}
                      className="hover:bg-slate-50"
                    >
                      <td className="border border-slate-800 px-2 py-1 text-center font-bold">
                        {rIdx === 0 ? gIdx + 1 : ""}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-center font-mono text-[10px]">
                        {rIdx === 0
                          ? formatDateId(group.shipmentDate)
                          : rIdx === 3
                          ? group.sppbNo
                          : ""}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-center">
                        {row.noUrut}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 font-medium text-slate-900">
                        {row.itemName}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-center font-semibold">
                        {row.quantity}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-center">
                        {row.unit}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-right font-mono">
                        {formatRupiah(row.unitPrice, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-right font-mono font-semibold">
                        {formatRupiah(row.totalPrice, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 font-semibold text-blue-900">
                        {rIdx === 0 ? group.workUnitFullName : ""}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-center whitespace-nowrap">
                        {rIdx === 0 ? formatDateId(group.deliveryDate) : ""}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-slate-500">
                        {rIdx === 0 ? group.notes ?? "" : ""}
                      </td>
                    </tr>
                  )).concat([
                    <tr
                      key={`${group.shipmentId}-subtotal`}
                      className="bg-amber-50/80 font-bold text-slate-900"
                    >
                      <td colSpan={4} className="border border-slate-800 px-3 py-1.5 text-center">
                        Jumlah ({group.workUnitName})
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center">
                        {formatNumber(group.totalQuantity)}
                      </td>
                      <td colSpan={2} className="border border-slate-800" />
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono">
                        {formatRupiah(group.totalValue, false)}
                      </td>
                      <td colSpan={3} className="border border-slate-800" />
                    </tr>,
                  ]);
                })}
                <tr className="bg-slate-200 font-extrabold text-slate-900">
                  <td
                    colSpan={4}
                    className="border border-slate-800 px-3 py-2 text-center uppercase"
                  >
                    Jumlah Total Pengeluaran
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-center">
                    {formatNumber(report.metrics.totalOutgoingQty)}
                  </td>
                  <td colSpan={2} className="border border-slate-800" />
                  <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                    {formatRupiah(report.metrics.totalOutgoingValue, false)}
                  </td>
                  <td colSpan={3} className="border border-slate-800" />
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 4: KARTU BARANG (Sheet: Kartu Brg) */}
        {activeTab === "kartu-barang" && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-800 text-[11px]">
              <thead>
                <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                  <th className="border border-slate-800 px-2 py-1.5 w-14">
                    No urut
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5 w-28">
                    TANGGAL
                  </th>
                  <th className="border border-slate-800 px-3 py-1.5">
                    URAIAN (NAMA BARANG)
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5 w-24">
                    MASUK
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5 w-24">
                    KELUAR
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5 w-24">
                    SISA
                  </th>
                  <th className="border border-slate-800 px-3 py-1.5">
                    KETERANGAN
                  </th>
                </tr>
                <tr className="bg-slate-100 text-slate-600 font-semibold text-center text-[10px]">
                  {Array.from({ length: 7 }, (_, i) => (
                    <th key={i} className="border border-slate-800 py-0.5">
                      {i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredMutations.map((m, idx) => {
                  const prev = filteredMutations[idx - 1];
                  const isFirstOfItem = !prev || prev.itemId !== m.itemId;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="border border-slate-800 px-2 py-1 text-center font-bold">
                        {isFirstOfItem ? m.itemNo : ""}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-center whitespace-nowrap">
                        {formatDateId(m.date)}
                      </td>
                      <td className="border border-slate-800 px-3 py-1 font-medium text-slate-900">
                        {m.itemName}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-center font-semibold text-blue-700">
                        {m.type === "MASUK" ? m.inQty : "-"}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-center font-semibold text-amber-700">
                        {m.type === "KELUAR" ? m.outQty : "-"}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-center font-bold text-slate-900">
                        {m.balanceQty}
                      </td>
                      <td className="border border-slate-800 px-3 py-1 text-slate-600 text-[10px]">
                        {m.type === "MASUK"
                          ? `Penerimaan (${m.counterparty})`
                          : `Penyaluran ke ${m.counterparty}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 5: KARTU PERSEDIAAN BARANG (Sheet: Kartu Sedia Brg) */}
        {activeTab === "kartu-persediaan" && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-800 text-[11px]">
              <thead>
                <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    NO
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    TANGGAL
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    NO./TGL SURAT DASAR PENERIMAAN / PENGELUARAN
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    URAIAN
                  </th>
                  <th colSpan={3} className="border border-slate-800 px-2 py-1">
                    BARANG - BARANG
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    HARGA SATUAN (Rp.)
                  </th>
                  <th colSpan={3} className="border border-slate-800 px-2 py-1">
                    JUMLAH HARGA BARANG YANG DITERIMA / DIKELUARKAN / SISA (Rp.)
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1.5">
                    KET
                  </th>
                </tr>
                <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                  <th className="border border-slate-800 px-2 py-1">MASUK</th>
                  <th className="border border-slate-800 px-2 py-1">KELUAR</th>
                  <th className="border border-slate-800 px-2 py-1">SISA</th>
                  <th className="border border-slate-800 px-2 py-1">
                    BERTAMBAH
                  </th>
                  <th className="border border-slate-800 px-2 py-1">
                    BERKURANG
                  </th>
                  <th className="border border-slate-800 px-2 py-1">SISA</th>
                </tr>
                <tr className="bg-slate-100 text-slate-600 font-semibold text-center text-[10px]">
                  {Array.from({ length: 12 }, (_, i) => (
                    <th key={i} className="border border-slate-800 py-0.5">
                      {i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredStockSummaries.map((item, idx) => (
                  <tr key={item.itemId} className="hover:bg-slate-50">
                    <td className="border border-slate-800 px-2 py-1 text-center">
                      {item.sortOrder}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center whitespace-nowrap">
                      {idx === 0 ? "12-03-2026" : ""}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-[10px]">
                      {idx === 0 &&
                        "Penerimaan : Surat Pesanan No : 59/PES/BRIDA/2026 Tanggal 10 Maret 2026"}
                      {idx === 4 && "Surat Perintah Pengeluaran Barang :"}
                      {idx === 5 && "Lihat di buku pengeluaran barang"}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 font-medium text-slate-900">
                      {item.name}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center font-semibold">
                      {item.incomingQty}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center font-semibold">
                      {item.outgoingQty}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center font-bold">
                      {item.remainingQty}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono">
                      {formatRupiah(item.unitPrice, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono">
                      {formatRupiah(item.incomingValue, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono">
                      {formatRupiah(item.outgoingValue, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono font-bold">
                      {formatRupiah(item.remainingValue, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1" />
                  </tr>
                ))}
                <tr className="bg-slate-200 font-bold text-slate-900">
                  <td
                    colSpan={4}
                    className="border border-slate-800 px-3 py-2 text-center uppercase"
                  >
                    Jumlah Total
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-center">
                    {formatNumber(
                      filteredStockSummaries.reduce(
                        (s, i) => s + i.incomingQty,
                        0
                      )
                    )}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-center">
                    {formatNumber(
                      filteredStockSummaries.reduce(
                        (s, i) => s + i.outgoingQty,
                        0
                      )
                    )}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-center">
                    {formatNumber(
                      filteredStockSummaries.reduce(
                        (s, i) => s + i.remainingQty,
                        0
                      )
                    )}
                  </td>
                  <td className="border border-slate-800 px-2 py-2" />
                  <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                    {formatRupiah(
                      filteredStockSummaries.reduce(
                        (s, i) => s + i.incomingValue,
                        0
                      ),
                      false
                    )}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                    {formatRupiah(
                      filteredStockSummaries.reduce(
                        (s, i) => s + i.outgoingValue,
                        0
                      ),
                      false
                    )}
                  </td>
                  <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                    {formatRupiah(
                      filteredStockSummaries.reduce(
                        (s, i) => s + i.remainingValue,
                        0
                      ),
                      false
                    )}
                  </td>
                  <td className="border border-slate-800 px-2 py-2" />
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 6: BUKU BARANG PAKAI HABIS (Sheet: Bk Brg Pk Hbs) */}
        {activeTab === "pakai-habis" && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-800 text-[11px]">
              <thead>
                <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1.5">
                    NO
                  </th>
                  <th colSpan={8} className="border border-slate-800 px-2 py-1">
                    P E N E R I M A A N
                  </th>
                  <th colSpan={4} className="border border-slate-800 px-2 py-1">
                    P E N G E L U A R A N
                  </th>
                  <th rowSpan={3} className="border border-slate-800 px-2 py-1.5">
                    Keterangan
                  </th>
                </tr>
                <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    Tanggal Diterima / No. BAST
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    Jenis / Nama Barang
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    Merek / Ukuran
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    Tahun Pembuatan
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    Jumlah Satuan / Barang
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    Harga Satuan (Rp.)
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    Tgl / No Kontrak / SP / SPK
                  </th>
                  <th colSpan={1} className="border border-slate-800 px-2 py-1">
                    BAST Pekerjaan
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    Tanggal Dikeluarkan
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    Diserahkan Kepada
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    Jumlah Barang Keluar
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                    Tgl / No. Surat Penyerahan
                  </th>
                </tr>
                <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                  <th className="border border-slate-800 px-2 py-1">
                    Tanggal & Nomor
                  </th>
                </tr>
                <tr className="bg-slate-100 text-slate-600 font-semibold text-center text-[10px]">
                  {Array.from({ length: 14 }, (_, i) => (
                    <th key={i} className="border border-slate-800 py-0.5">
                      {i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.consumableBookRows.map((row, idx) => (
                  <tr key={row.itemId} className="hover:bg-slate-50">
                    <td className="border border-slate-800 px-2 py-1 text-center">
                      {row.no}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center font-mono text-[10px]">
                      {idx === 0
                        ? formatDateId(row.receiptDate)
                        : idx === 2
                        ? row.bastNo
                        : ""}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 font-medium text-slate-900">
                      {row.itemName}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center">
                      {row.specification}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center">
                      {row.manufactureYear}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center font-semibold">
                      {row.incomingQty}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-mono">
                      {formatRupiah(row.unitPrice, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center font-mono text-[10px]">
                      {idx === 0
                        ? formatDateId(row.orderDate)
                        : idx === 2
                        ? row.orderNo
                        : ""}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center font-mono text-[10px]">
                      {idx === 0
                        ? `${formatDateId(row.bastDate)} • ${row.bastNo}`
                        : ""}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center whitespace-nowrap">
                      {idx === 0 ? formatDateId(row.shipmentDate) : ""}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-[10px]">
                      {idx === 0
                        ? "Lihat di buku pengeluaran barang"
                        : row.deliveredTo}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center font-semibold">
                      {row.outgoingQty}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-center text-[10px]">
                      {idx === 0
                        ? formatDateId(row.deliveryDate)
                        : idx === 2
                        ? "Lihat di buku surat perintah pengeluaran barang"
                        : ""}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-[10px] text-slate-600">
                      {row.notes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

