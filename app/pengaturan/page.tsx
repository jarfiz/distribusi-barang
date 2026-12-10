import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { SettingsPanel } from "@/components/settings-panel";

async function PengaturanContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{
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

  return (
    <SettingsPanel
      report={report}
      currentUser={{
        name: session.user.name,
        email: session.user.email,
      }}
    />
  );
}

export default function PengaturanPage({
  searchParams,
}: {
  searchParams: Promise<{
    semester?: string;
    year?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm sm:text-base font-bold text-slate-600">
          Memuat Pengaturan & Master Data...
        </div>
      }
    >
      <PengaturanContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
