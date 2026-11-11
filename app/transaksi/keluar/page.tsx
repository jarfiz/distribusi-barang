import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileSpreadsheet, ArrowLeft } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { OutgoingTransactionForm } from "@/components/transactions/outgoing-form";

async function OutgoingPageContent() {
  const session = await getServerSession();
  if (!session?.user) {
    redirect("/login");
  }

  const report = await getFullInventoryReport(1, 2026);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border-2 border-slate-300 bg-white p-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Tambah Surat Pengeluaran Barang (SPPB) Baru
          </h1>
          <p className="text-sm text-slate-600">
            Atau Bapak dapat langsung mengubah angka pembagian BRIDA / SSTP /
            KRS di{" "}
            <Link href="/" className="font-bold text-emerald-700 underline">
              Buku Kerja Utama (Excel)
            </Link>{" "}
            dengan lebih mudah.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Buku Kerja Utama
          </Link>
          <Link
            href="/?sheet=pengeluaran"
            className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            Lihat Sheet Pengeluaran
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

export default function OutgoingTransactionPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border-2 border-slate-300 bg-white p-8 text-center text-base font-bold text-slate-600">
          Memuat halaman pengeluaran barang...
        </div>
      }
    >
      <OutgoingPageContent />
    </Suspense>
  );
}
