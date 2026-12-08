import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { OfficialReports } from "@/components/official-reports";

async function LaporanContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{
    book?: string;
    sheet?: string;
    tab?: string;
    semester?: string;
    year?: string;
  }>;
}) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect("/login");
  }

  const params = await searchParamsPromise;
  const semester = Number(params.semester) === 2 ? 2 : 1;
  const budgetYear = Number(params.year) || 2026;
  const initialBook = params.book || params.sheet || params.tab || "terima";

  const report = await getFullInventoryReport(semester, budgetYear);

  return <OfficialReports report={report} initialBook={initialBook} />;
}

export default function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{
    book?: string;
    sheet?: string;
    tab?: string;
    semester?: string;
    year?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm sm:text-base font-bold text-slate-600">
          Menyiapkan 6 Buku Laporan Kedinasan...
        </div>
      }
    >
      <LaporanContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
