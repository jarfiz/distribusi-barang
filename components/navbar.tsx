"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  LayoutDashboard,
  ArrowDownToLine,
  ArrowUpFromLine,
  FileSpreadsheet,
  Download,
  RotateCcw,
  Zap,
  Database,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { resetDatabaseToInitialExcelAction } from "@/lib/actions/transactions";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
  {
    href: "/transaksi/masuk",
    label: "Barang Masuk (Faktur/BAST)",
    icon: ArrowDownToLine,
  },
  {
    href: "/transaksi/keluar",
    label: "Barang Keluar (SPPB)",
    icon: ArrowUpFromLine,
  },
  {
    href: "/laporan",
    label: "6 Buku Laporan Dinas",
    icon: FileSpreadsheet,
  },
];

export function Navbar({ isNeonConnected }: { isNeonConnected?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleReset = () => {
    if (
      !window.confirm(
        "Kembalikan seluruh data ke kondisi awal buku Excel (18 item, Total Rp 7.516.000)?"
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await resetDatabaseToInitialExcelAction();
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      {/* Top Institutional Banner */}
      <div className="bg-slate-900 text-slate-100 text-xs py-1.5 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-300 border border-amber-400/30">
              <Zap className="h-3 w-3" /> SI-BMD ALE
            </span>
            <span className="font-medium text-slate-200">
              Badan Riset dan Inovasi Daerah (BRIDA) Provinsi Sumatera Selatan
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                isNeonConnected
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "bg-sky-500/20 text-sky-300 border border-sky-500/30"
              )}
              title={
                isNeonConnected
                  ? "Terhubung ke Neon PostgreSQL via DATABASE_URL"
                  : "Menggunakan PostgreSQL lokal (.pgdata). Isi DATABASE_URL di .env untuk beralih ke Neon PostgreSQL."
              }
            >
              <Database className="h-3 w-3" />
              {isNeonConnected
                ? "Neon PostgreSQL Aktif"
                : "PostgreSQL Lokal (Siap .env Neon)"}
            </span>
            <button
              type="button"
              onClick={handleReset}
              disabled={isPending}
              className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              title="Reset data kembali ke kondisi awal 1. BUKU TERIMA DAN KELUAR ALE SMT I.xls"
            >
              <RotateCcw
                className={cn("h-3 w-3", isPending && "animate-spin")}
              />
              <span>Reset Data Awal Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Nav */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white font-bold shadow-sm group-hover:bg-blue-800 transition-colors">
                ALE
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 leading-tight">
                  Penatausahaan Persediaan BMD
                </div>
                <div className="text-xs text-slate-500">
                  Komponen Alat Listrik & Elektronik
                </div>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-blue-50 text-blue-700 font-semibold"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/api/export/excel?semester=1&year=2026"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors"
            >
              <Download className="h-4 w-4" />
              <span>Unduh Excel Lengkap (.xlsx)</span>
            </a>
          </div>
        </div>

        {/* Mobile Nav */}
        <nav className="flex md:hidden items-center gap-1 overflow-x-auto pb-2.5 pt-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  isActive
                    ? "bg-blue-50 text-blue-700 font-semibold"
                    : "text-slate-600 hover:bg-slate-100"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
