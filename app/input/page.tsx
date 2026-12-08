import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { UnifiedEntryForm } from "@/components/unified-entry-form";

async function InputTerpaduContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{
    semester?: string;
    year?: string;
    edit?: string;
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

  return <UnifiedEntryForm report={report} editItemId={params.edit} />;
}

export default function InputTerpaduPage({
  searchParams,
}: {
  searchParams: Promise<{
    semester?: string;
    year?: string;
    edit?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm sm:text-base font-bold text-slate-600">
          Memuat Formulir Terpadu SI-BMD ALE...
        </div>
      }
    >
      <InputTerpaduContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
