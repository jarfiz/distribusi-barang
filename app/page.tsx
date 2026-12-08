import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { DashboardHome } from "@/components/dashboard-home";

const REPORT_BOOK_IDS = new Set([
  "terima",
  "pembagian",
  "pengeluaran",
  "kartu-barang",
  "kartu-persediaan",
  "pakai-habis",
]);

async function MainDashboardContent({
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
  const legacyTarget = params.sheet || params.tab;

  if (legacyTarget === "master") {
    redirect(`/pengaturan?semester=${semester}&year=${budgetYear}`);
  }
  if (legacyTarget && REPORT_BOOK_IDS.has(legacyTarget)) {
    redirect(`/laporan?book=${legacyTarget}&semester=${semester}&year=${budgetYear}`);
  }

  const report = await getFullInventoryReport(semester, budgetYear);

  return <DashboardHome report={report} />;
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
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm sm:text-base font-bold text-slate-600">
          Memuat Ringkasan Persediaan Komponen ALE BRIDA Provinsi Sumatera
          Selatan...
        </div>
      }
    >
      <MainDashboardContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
