import { Suspense } from "react";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { ReportsViewer } from "@/components/reports/reports-viewer";

async function ReportsPageContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{
    tab?: string;
    semester?: string;
    year?: string;
  }>;
}) {
  const params = await searchParamsPromise;
  const semester = Number(params.semester) === 2 ? 2 : 1;
  const budgetYear = Number(params.year) || 2026;
  const report = await getFullInventoryReport(semester, budgetYear);

  return <ReportsViewer report={report} initialTab={params.tab} />;
}

export default function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; semester?: string; year?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Menyusun 6 Buku Laporan Kedinasan BRIDA Provinsi Sumatera Selatan...
        </div>
      }
    >
      <ReportsPageContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
