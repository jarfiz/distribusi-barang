import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileSpreadsheet, ArrowLeft } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { OutgoingTransactionForm } from "@/components/transactions/outgoing-form";

async function OutgoingPageContent({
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
            Tambah Surat Pengeluaran Barang (SPPB) Baru
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Atau langsung ubah angka pembagian BRIDA / SSTP / KRS di{" "}
            <Link href="/" className="font-bold text-emerald-700 underline">
              Tabel Kerja Utama
            </Link>{" "}
            dengan lebih cepat.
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
            href={`/?sheet=pengeluaran&semester=${semester}&year=${budgetYear}`}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            Lihat Buku Pengeluaran
          </Link>
        </div>
      </div>

      <OutgoingTransactionForm
        items={report.stockSummaries}
        workUnits={report.master.workUnits}
        defaultSemester={report.semester}
        defaultYear={report.budgetYear}
      />
    </div>
  );
}

export default function OutgoingTransactionPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string; year?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm sm:text-base font-bold text-slate-600">
          Memuat halaman pengeluaran barang...
        </div>
      }
    >
      <OutgoingPageContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
