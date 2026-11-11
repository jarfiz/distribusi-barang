"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  FileSpreadsheet,
  Download,
  RotateCcw,
  Trash2,
  ArrowDownToLine,
  ArrowUpFromLine,
  Printer,
  LogOut,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  resetDatabaseToInitialExcelAction,
  clearAllDataForOfficialUseAction,
} from "@/lib/actions/transactions";
import { useSession, signOut } from "@/lib/auth-client";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { data: sessionData } = useSession();
  const isLoginPage = pathname.startsWith("/login");

  const handleLogout = async () => {
    await signOut();
    toast.success("Berhasil keluar dari sesi akun.");
    router.push("/login");
    router.refresh();
  };

  const handleClearForOfficialUse = () => {
    if (
      !window.confirm(
        "KOSONGKAN DATA CONTOH (MULAI RESMI):\n\nApakah Bapak yakin ingin menghapus seluruh data contoh/referensi (18 barang & transaksi) agar tabel menjadi kosong dan siap diisi data resmi yang baru?\n\n(Daftar Unit Kerja BRIDA, SSTP, dan KRS tetap tersimpan)"
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await clearAllDataForOfficialUseAction();
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  const handleResetToReference = () => {
    if (
      !window.confirm(
        "MUAT DATA CONTOH REFERENSI:\n\nApakah Bapak ingin menampilkan kembali 18 barang contoh dari file Excel asli (Total Rp 7.516.000) sebagai bahan referensi?"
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
    <header className="sticky top-0 z-40 border-b-2 border-emerald-900 bg-emerald-800 text-white shadow-md">
      <div className="mx-auto max-w-[1920px] px-4 sm:px-8 lg:px-12 2xl:px-16">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between py-4 gap-4">
          {/* Brand Title - Simple, Big, Clear */}
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-800 font-extrabold text-lg shadow-xs">
                <FileSpreadsheet className="h-7 w-7" />
              </div>
              <div>
                <div className="text-base sm:text-lg font-extrabold tracking-tight text-white leading-snug">
                  BUKU TERIMA & KELUAR BARANG (ALE)
                </div>
                <div className="text-xs sm:text-sm text-emerald-100 font-medium">
                  BRIDA Provinsi Sumatera Selatan — Komponen Alat Listrik &
                  Elektronik
                </div>
              </div>
            </Link>
          </div>

          {/* Action Buttons - Big & Easy to Read for 40+ Users */}
          {!isLoginPage && (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/"
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors",
                  pathname === "/"
                    ? "bg-white text-emerald-900 shadow-xs"
                    : "bg-emerald-700/80 text-white hover:bg-emerald-700"
                )}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Buku Kerja Utama (Excel)
              </Link>

              <Link
                href="/transaksi/masuk"
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors",
                  pathname.startsWith("/transaksi/masuk")
                    ? "bg-white text-emerald-900 shadow-xs"
                    : "bg-emerald-700/80 text-white hover:bg-emerald-700"
                )}
              >
                <ArrowDownToLine className="h-4 w-4" />+ Faktur Masuk Baru
              </Link>

              <Link
                href="/transaksi/keluar"
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors",
                  pathname.startsWith("/transaksi/keluar")
                    ? "bg-white text-emerald-900 shadow-xs"
                    : "bg-emerald-700/80 text-white hover:bg-emerald-700"
                )}
              >
                <ArrowUpFromLine className="h-4 w-4" />+ SPPB Keluar Baru
              </Link>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700/80 px-3.5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                title="Cetak tabel yang sedang tampil ke printer / PDF"
              >
                <Printer className="h-4 w-4" />
                Cetak
              </button>

              <a
                href="/api/export/excel?semester=1&year=2026"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-sm hover:bg-amber-300 transition-colors"
              >
                <Download className="h-4 w-4" />
                Download Excel (.xlsx)
              </a>

              <button
                type="button"
                onClick={handleClearForOfficialUse}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300/80 bg-rose-900/80 px-3 py-2.5 text-xs font-bold text-white hover:bg-rose-800 transition-colors cursor-pointer disabled:opacity-50"
                title="Kosongkan 18 data contoh referensi untuk mulai mengisi data resmi dari nol"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Kosongkan Data (Mulai Resmi)
              </button>

              <button
                type="button"
                onClick={handleResetToReference}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/60 bg-emerald-900/60 px-3 py-2.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-900 transition-colors cursor-pointer disabled:opacity-50"
                title="Tampilkan kembali 18 barang contoh referensi sesuai file Excel asli"
              >
                <RotateCcw
                  className={cn("h-3.5 w-3.5", isPending && "animate-spin")}
                />
                Muat Contoh Excel
              </button>

              {sessionData?.user && (
                <div className="flex items-center gap-2 pl-1 border-l border-emerald-600/80">
                  <span className="hidden 2xl:inline-flex items-center gap-1.5 rounded-xl bg-emerald-900/70 px-3 py-2 text-xs font-bold text-emerald-100">
                    <UserCheck className="h-3.5 w-3.5 text-amber-300" />
                    {sessionData.user.name}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900/80 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-slate-950 transition-colors cursor-pointer"
                    title="Keluar dari akun"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Keluar
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
