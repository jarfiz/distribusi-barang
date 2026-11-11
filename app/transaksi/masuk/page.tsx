import { Suspense } from "react";
import Link from "next/link";
import { FileSpreadsheet, ArrowUpFromLine } from "lucide-react";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { IncomingTransactionForm } from "@/components/transactions/incoming-form";
import { formatDateId, formatRupiah } from "@/lib/utils";

async function IncomingPageContent() {
  const report = await getFullInventoryReport(1, 2026);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Transaksi Barang Masuk (Penerimaan Komponen ALE)
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Catat Faktur & BAST dari Rekanan/Penyedia. Seluruh 6 buku laporan
            kedinasan akan terhitung secara otomatis.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/transaksi/keluar"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowUpFromLine className="h-3.5 w-3.5 text-amber-600" />
            Ke Form Barang Keluar
          </Link>
          <Link
            href="/laporan?tab=terima"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Lihat Buku Penerimaan
          </Link>
        </div>
      </div>

      <IncomingTransactionForm
        items={report.stockSummaries}
        vendors={report.master.vendors}
        defaultSemester={report.semester}
        defaultYear={report.budgetYear}
      />

      {/* History Table of Incoming Items */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Riwayat Buku Penerimaan Barang (Semester {report.semester} Tahun{" "}
              {report.budgetYear})
            </h3>
            <p className="text-xs text-slate-500">
              Total {report.incomingRows.length} item penerimaan tercatat
            </p>
          </div>
          <span className="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
            Total Penerimaan: {formatRupiah(report.metrics.totalIncomingValue)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 font-semibold">
                <th className="py-2.5 px-3 text-center">No</th>
                <th className="py-2.5 px-3">Tanggal</th>
                <th className="py-2.5 px-3">Dari (Rekanan)</th>
                <th className="py-2.5 px-3">No. & Tgl Faktur</th>
                <th className="py-2.5 px-3">Nama Barang</th>
                <th className="py-2.5 px-3 text-center">Qty</th>
                <th className="py-2.5 px-3 text-center">Satuan</th>
                <th className="py-2.5 px-3 text-right">Harga Satuan</th>
                <th className="py-2.5 px-3 text-right">Jumlah Harga</th>
                <th className="py-2.5 px-3">No. & Tgl BAST</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {report.incomingRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/80">
                  <td className="py-2 px-3 text-center text-slate-500">
                    {row.no}
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    {formatDateId(row.receiptDate)}
                  </td>
                  <td className="py-2 px-3 font-medium text-slate-800">
                    {row.vendorName}
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                    {row.invoiceNo} ({formatDateId(row.invoiceDate)})
                  </td>
                  <td className="py-2 px-3 font-semibold text-slate-900">
                    {row.itemName}{" "}
                    <span className="font-normal text-slate-500">
                      ({row.specification})
                    </span>
                  </td>
                  <td className="py-2 px-3 text-center font-bold text-blue-700">
                    {row.quantity}
                  </td>
                  <td className="py-2 px-3 text-center text-slate-600">
                    {row.unit}
                  </td>
                  <td className="py-2 px-3 text-right font-mono">
                    {formatRupiah(row.unitPrice, false)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">
                    {formatRupiah(row.totalPrice, false)}
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                    {row.bastNo} ({formatDateId(row.bastDate)})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function IncomingTransactionPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat halaman transaksi barang masuk...
        </div>
      }
    >
      <IncomingPageContent />
    </Suspense>
  );
}
