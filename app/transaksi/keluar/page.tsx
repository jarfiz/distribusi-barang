import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";

async function RedirectOutgoingContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ semester?: string; year?: string }>;
}): Promise<React.ReactNode> {
  const session = await getServerSession();
  if (!session?.user) {
    redirect("/login");
  }

  const params = await searchParamsPromise;
  const semester = Number(params.semester) === 2 ? 2 : 1;
  const budgetYear = Number(params.year) || 2026;
  redirect(`/input?semester=${semester}&year=${budgetYear}`);
}

export default function OutgoingTransactionPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string; year?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm font-bold text-slate-600">
          Mengalihkan ke Form Input Data Terpadu...
        </div>
      }
    >
      <RedirectOutgoingContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
