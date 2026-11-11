import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { ExcelWorkbook } from "@/components/excel-workbook";

async function MainWorkbookContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{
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

  const report = await getFullInventoryReport(semester, budgetYear);
  const initialSheet = params.sheet || params.tab || "utama";

  return <ExcelWorkbook report={report} initialSheet={initialSheet} />;
}

export default function HomePage({
  searchParams,
}: {
  searchParams: Promise<{
    sheet?: string;
    tab?: string;
    semester?: string;
    year?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border-2 border-slate-300 bg-white p-10 text-center text-base font-bold text-slate-600">
          Sedang membuka Buku Kerja Persediaan Komponen ALE BRIDA Provinsi
          Sumatera Selatan...
        </div>
      }
    >
      <MainWorkbookContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
