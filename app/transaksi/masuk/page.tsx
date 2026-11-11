import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileSpreadsheet, ArrowLeft } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { IncomingTransactionForm } from "@/components/transactions/incoming-form";
import { formatDateId, formatRupiah } from "@/lib/utils";

async function IncomingPageContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ semester?: string; year?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect("/login");
  }

  const params = await searchParamsPromise;
  const semester = Number(params.semester) === 2 ? 2 : 1;
  const budgetYear = Number(params.year) || 2026;
  const report = await getFullInventoryReport(semester, budgetYear);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Tambah Faktur Barang Masuk Baru
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Gunakan halaman ini jika ada Faktur / BAST pengadaan baru dari CV
            Rekanan, atau kembali ke{" "}
            <Link href="/" className="font-bold text-emerald-700 underline">
              Tabel Kerja Utama
            </Link>
            .
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={`/?semester=${semester}&year=${budgetYear}`}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-emerald-800 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Tabel Utama
          </Link>
          <Link
            href={`/?sheet=terima&semester=${semester}&year=${budgetYear}`}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            Lihat Buku Terima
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
      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              Daftar Barang Masuk Tercatat (Semester {report.semester} Tahun{" "}
              {report.budgetYear})
            </h3>
          </div>
          <span className="text-xs sm:text-sm font-bold text-emerald-800 bg-emerald-50 px-3.5 py-1 rounded-full border border-emerald-200">
            Total: {formatRupiah(report.metrics.totalIncomingValue)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-800 border-b border-slate-300 font-bold">
                <th className="py-2.5 px-3 text-center">No</th>
                <th className="py-2.5 px-3">Tanggal</th>
                <th className="py-2.5 px-3">Dari (Rekanan)</th>
                <th className="py-2.5 px-3">No. Faktur</th>
                <th className="py-2.5 px-3">Nama Barang</th>
                <th className="py-2.5 px-3 text-center">Jumlah</th>
                <th className="py-2.5 px-3 text-center">Satuan</th>
                <th className="py-2.5 px-3 text-right">Harga Satuan</th>
                <th className="py-2.5 px-3 text-right">Jumlah Harga</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {report.incomingRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/80">
                  <td className="py-2 px-3 text-center font-bold text-slate-500">
                    {row.no}
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    {formatDateId(row.receiptDate)}
                  </td>
                  <td className="py-2 px-3 font-semibold text-slate-800">
                    {row.vendorName}
                  </td>
                  <td className="py-2 px-3 font-mono text-xs text-slate-700">
                    {row.invoiceNo}
                  </td>
                  <td className="py-2 px-3 font-bold text-slate-900">
                    {row.itemName}{" "}
                    <span className="font-normal text-slate-500">
                      ({row.specification})
                    </span>
                  </td>
                  <td className="py-2 px-3 text-center font-bold text-slate-900">
                    {row.quantity}
                  </td>
                  <td className="py-2 px-3 text-center text-slate-600">
                    {row.unit}
                  </td>
                  <td className="py-2 px-3 text-right font-mono">
                    {formatRupiah(row.unitPrice, false)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                    {formatRupiah(row.totalPrice, false)}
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

export default function IncomingTransactionPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string; year?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm sm:text-base font-bold text-slate-600">
          Memuat halaman barang masuk...
        </div>
      }
    >
      <IncomingPageContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
