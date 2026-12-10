"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Download,
  FileText,
  PackageCheck,
  PackagePlus,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import type {
  FullInventoryReport,
  ItemStockSummary,
} from "@/lib/services/inventory";
import { deleteItemCascadeAction } from "@/lib/actions/crud";
import {
  clearAllDataForOfficialUseAction,
  resetDatabaseToInitialExcelAction,
} from "@/lib/actions/transactions";
import { formatDateId, formatNumber, formatRupiah } from "@/lib/utils";

type StockFilter = "all" | "in-stock" | "distributed";

export function DashboardHome({ report }: { report: FullInventoryReport }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("si-bmd-sync-state", {
        detail: { semester: report.semester },
      })
    );
  }, [report.semester]);

  const primaryReceipt = report.master.receipts[0];
  const isSeedReferenceLoaded =
    report.master.receipts.some((r) => r.id === "receipt-sativa-2026-01") ||
    report.stockSummaries.some((i) => i.itemId.startsWith("item-ale-0"));

  const handleClearForOfficialUse = () => {
    if (
      !window.confirm(
        "KOSONGKAN DATA CONTOH (MULAI RESMI):\n\nApakah Bapak/Ibu yakin ingin menghapus 18 data contoh referensi & riwayat transaksinya agar buku kerja bersih (0 barang) dan siap diisi data resmi?"
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await clearAllDataForOfficialUseAction();
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  const handleLoadReferenceData = () => {
    if (
      !window.confirm(
        "MUAT DATA CONTOH REFERENSI:\n\nMuat kembali 18 barang contoh beserta Faktur & SPPB sesuai file Excel Semester I (Total Rp 7.516.000)?"
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await resetDatabaseToInitialExcelAction();
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  const handleDeleteItem = (item: ItemStockSummary) => {
    if (
      !window.confirm(
        `Hapus barang "${item.name}" dari daftar beserta seluruh riwayat laporannya?`
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await deleteItemCascadeAction(item.itemId);
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredItems = report.stockSummaries.filter((item) => {
    const matchesSearch =
      !normalizedQuery ||
      item.name.toLowerCase().includes(normalizedQuery) ||
      item.specification.toLowerCase().includes(normalizedQuery);
    if (!matchesSearch) return false;
    if (stockFilter === "in-stock") return item.remainingQty > 0;
    if (stockFilter === "distributed") return item.remainingQty <= 0;
    return true;
  });

  const periodSuffix = `semester=${report.semester}&year=${report.budgetYear}`;

  return (
    <div className="space-y-6">
      {/* Government Page Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 border border-slate-200 px-3 py-0.5 text-xs font-bold text-[#0B2545]">
            <span>Semester {report.semester === 1 ? "I" : "II"}</span>
            <span>•</span>
            <span>Tahun Anggaran {report.budgetYear}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Ringkasan Persediaan — {report.category.name}
          </h1>
          <p className="text-sm text-slate-600">
            Pantau stok masuk, pembagian unit kerja, dan unduh 6 buku laporan
            kedinasan BRIDA Provinsi Sumatera Selatan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href={`/input?${periodSuffix}`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#047857] px-5 py-3 text-sm font-extrabold text-white shadow-xs hover:bg-emerald-800 transition-colors"
          >
            <PackagePlus className="h-4 w-4" />+ Catat Barang & Pembagian
          </Link>

          <a
            href={`/api/export/excel?${periodSuffix}`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50 transition-colors"
          >
            <Download className="h-4 w-4 text-[#047857]" />
            Unduh Excel (.xlsx)
          </a>
        </div>
      </div>

      {/* Subtle Seed Reference Strip */}
      {isSeedReferenceLoaded && (
        <div className="rounded-xl border border-amber-300/80 bg-amber-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-amber-950">
            <strong>Data Contoh Referensi (18 Barang Excel Semester I):</strong>{" "}
            Gunakan sebagai panduan awal, atau kosongkan bila sudah siap
            mencatat data resmi.
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={handleClearForOfficialUse}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Kosongkan Data Contoh (Mulai Resmi)
          </button>
        </div>
      )}

      {/* 4 Clean Executive Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Nilai Barang Masuk
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">
              {formatRupiah(report.metrics.totalIncomingValue)}
            </div>
            <div className="mt-1 text-xs font-medium text-slate-500">
              {report.metrics.totalItemsCount} jenis barang (
              {formatNumber(report.metrics.totalIncomingQty)} satuan)
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B2545]/10 text-[#0B2545]">
            <Wallet className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Penyaluran BRIDA Sumsel
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">
              {formatRupiah(report.metrics.bridaValue)}
            </div>
            <div className="mt-1 text-xs font-medium text-slate-500">
              Kantor Induk BRIDA Provinsi Sumsel
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#047857]">
            <Building2 className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Penyaluran UPTB SSTP & KRS
            </div>
            <div className="mt-2 text-base xl:text-lg font-extrabold text-slate-900">
              SSTP: {formatRupiah(report.metrics.sstpValue)}
            </div>
            <div className="text-base xl:text-lg font-extrabold text-slate-900">
              KRS: {formatRupiah(report.metrics.krsValue)}
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <PackageCheck className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Sisa Stok Gudang Aktif
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#047857]">
              {formatNumber(report.metrics.totalRemainingQty)} Satuan
            </div>
            <div className="mt-1 text-xs font-medium text-slate-500">
              Nilai sisa: {formatRupiah(report.metrics.totalRemainingValue)}
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#047857]">
            <Warehouse className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Active Receipt Document Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-[#047857]" />
            Dokumen Surat Penerimaan Aktif
          </div>
          {primaryReceipt ? (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs sm:text-sm text-slate-700">
              <span>
                CV/Rekanan:{" "}
                <strong className="text-slate-900">
                  {report.master.vendors.find(
                    (v) => v.id === primaryReceipt.vendorId
                  )?.name ?? "CV. Sativa Jaya"}
                </strong>
              </span>
              <span>
                No. Faktur:{" "}
                <strong className="font-mono text-slate-900">
                  {primaryReceipt.invoiceNo}
                </strong>{" "}
                ({formatDateId(primaryReceipt.invoiceDate)})
              </span>
              <span>
                No. BAST:{" "}
                <strong className="font-mono text-slate-900">
                  {primaryReceipt.bastNo}
                </strong>
              </span>
              <span>
                No. SP:{" "}
                <strong className="font-mono text-slate-900">
                  {primaryReceipt.orderNo ?? "-"}
                </strong>
              </span>
            </div>
          ) : (
            <div className="text-xs sm:text-sm text-slate-500">
              Belum ada surat penerimaan pada periode ini. Klik{" "}
              <strong>&ldquo;+ Catat Barang & Pembagian&rdquo;</strong> untuk
              memulai.
            </div>
          )}
        </div>

        <Link
          href={`/laporan?book=terima&${periodSuffix}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 transition-colors shrink-0 self-start sm:self-center"
        >
          <Pencil className="h-3.5 w-3.5 text-[#047857]" />
          Ubah di Buku Terima
        </Link>
      </div>

      {/* Clean Searchable Inventory Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {/* Table Filter Toolbar */}
        <div className="border-b border-slate-200 bg-slate-50/60 px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative w-full md:max-w-sm">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama barang atau merek..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#047857] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: `Semua (${report.stockSummaries.length})` },
                {
                  id: "in-stock",
                  label: `Ada Sisa Stok (${
                    report.stockSummaries.filter((i) => i.remainingQty > 0)
                      .length
                  })`,
                },
                {
                  id: "distributed",
                  label: `Habis Tersalurkan (${
                    report.stockSummaries.filter((i) => i.remainingQty <= 0)
                      .length
                  })`,
                },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStockFilter(pill.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  stockFilter === pill.id
                    ? "bg-[#0B2545] text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-sm">
            <thead>
              <tr className="bg-[#0B2545] text-white text-xs font-bold uppercase tracking-wider">
                <th className="py-3.5 px-3 text-center w-12">No</th>
                <th className="py-3.5 px-4 text-left">Barang & Merek</th>
                <th className="py-3.5 px-3 text-center w-24">Masuk</th>
                <th className="py-3.5 px-4 text-left">Pembagian Unit</th>
                <th className="py-3.5 px-3 text-center w-24">Sisa</th>
                <th className="py-3.5 px-4 text-right w-36">Harga Satuan</th>
                <th className="py-3.5 px-4 text-right w-40">Total Nilai</th>
                <th className="py-3.5 px-4 text-center w-44">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {report.stockSummaries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center bg-slate-50/40">
                    <div className="mx-auto max-w-lg space-y-3">
                      <div className="text-base sm:text-lg font-extrabold text-slate-900">
                        Buku Kerja Bersih & Siap Digunakan Secara Resmi
                      </div>
                      <p className="text-sm text-slate-600">
                        Belum ada data barang pada periode ini. Silakan mulai
                        catat barang resmi pertama Anda melalui satu formulir
                        terpadu.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <Link
                          href={`/input?${periodSuffix}`}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#047857] px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
                        >
                          <PackagePlus className="h-4 w-4" />
                          Mulai Catat Barang Pertama
                        </Link>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={handleLoadReferenceData}
                          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="h-4 w-4" />
                          Muat 18 Data Contoh Referensi
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-6 py-10 text-center text-sm font-semibold text-slate-500"
                  >
                    Tidak ada barang yang cocok dengan pencarian atau filter.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr
                    key={item.itemId}
                    className="bg-white even:bg-slate-50/60 hover:bg-emerald-50/40 transition-colors"
                  >
                    <td className="py-3.5 px-3 text-center font-bold text-slate-500">
                      {item.sortOrder}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{item.name}</div>
                      <div className="text-xs text-slate-500">
                        Merek: {item.specification} • Satuan: {item.unit}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center font-extrabold text-slate-900">
                      {item.incomingQty}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                        {item.qtyBrida > 0 && (
                          <span className="rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-slate-800">
                            BRIDA: {item.qtyBrida}
                          </span>
                        )}
                        {item.qtySstp > 0 && (
                          <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-emerald-800">
                            SSTP: {item.qtySstp}
                          </span>
                        )}
                        {item.qtyKrs > 0 && (
                          <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-800">
                            KRS: {item.qtyKrs}
                          </span>
                        )}
                        {item.outgoingQty === 0 && (
                          <span className="text-slate-400 font-normal">
                            Belum disalurkan
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span
                        className={`inline-block rounded-lg px-2.5 py-0.5 text-xs font-extrabold ${
                          item.remainingQty > 0
                            ? "bg-emerald-50 text-[#047857] border border-emerald-200"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.remainingQty}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-700">
                      {formatRupiah(item.unitPrice, false)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-extrabold text-slate-900">
                      {formatRupiah(item.incomingValue, false)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <Link
                          href={`/input?edit=${item.itemId}&${periodSuffix}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#047857] hover:bg-[#047857] hover:text-white transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Ubah / Bagi
                        </Link>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleDeleteItem(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                          title="Hapus Barang"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {report.stockSummaries.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 text-slate-900 font-extrabold text-sm border-t-2 border-slate-300">
                  <td colSpan={2} className="py-3.5 px-4 text-right uppercase text-xs">
                    Jumlah Total Keseluruhan
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    {formatNumber(report.metrics.totalIncomingQty)}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-700">
                    Keluar: {formatNumber(report.metrics.totalOutgoingQty)} satuan
                  </td>
                  <td className="py-3.5 px-3 text-center text-[#047857]">
                    {formatNumber(report.metrics.totalRemainingQty)}
                  </td>
                  <td className="py-3.5 px-4" />
                  <td className="py-3.5 px-4 text-right font-mono text-[#047857]">
                    {formatRupiah(report.metrics.totalIncomingValue)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
