"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
  ChevronDown,
  ChevronRight,
  Building2,
  LayoutDashboard,
  FolderKanban,
  FileCheck2,
  Settings,
  Menu,
  X,
  ShieldCheck,
  Calendar,
  BookOpenCheck,
  ClipboardList,
  Layers,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  resetDatabaseToInitialExcelAction,
  clearAllDataForOfficialUseAction,
} from "@/lib/actions/transactions";
import { useSession, signOut } from "@/lib/auth-client";

export function selectWorkbookSheet(sheetId: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("si-bmd-select-sheet", { detail: { sheetId } })
    );
  }
}

export function Navbar({ children }: { children?: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { data: sessionData } = useSession();
  const isLoginPage = pathname.startsWith("/login");

  // Sidebar states
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeSheetNav, setActiveSheetNav] = useState<string>("utama");

  // Sidebar collapsible dropdown groups
  const [openGroups, setOpenGroups] = useState<{
    transaksi: boolean;
    laporan: boolean;
    master: boolean;
  }>({
    transaksi: true,
    laporan: true,
    master: true,
  });

  // Topbar dropdown menus
  const [openExportMenu, setOpenExportMenu] = useState(false);
  const [openProfileMenu, setOpenProfileMenu] = useState(false);
  const [openPeriodMenu, setOpenPeriodMenu] = useState(false);
  const [selectedSemester, setSelectedSemester] = useState<1 | 2>(1);

  const toggleGroup = (key: keyof typeof openGroups) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSheetNavigate = (sheetId: string) => {
    setActiveSheetNav(sheetId);
    setSidebarOpenMobile(false);
    if (pathname === "/" || pathname === "/laporan") {
      selectWorkbookSheet(sheetId);
      window.history.replaceState(null, "", `/?sheet=${sheetId}`);
    } else {
      router.push(`/?sheet=${sheetId}`);
    }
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

  const handleLogout = async () => {
    setOpenProfileMenu(false);
    await signOut();
    toast.success("Berhasil keluar dari sistem SI-BMD ALE.");
    router.push("/login");
    router.refresh();
  };

  // Clean government portal header when on /login
  if (isLoginPage) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-100">
        <header className="border-b-4 border-amber-500 bg-slate-900 text-white shadow-md">
          <div className="mx-auto max-w-[1920px] px-4 sm:px-8 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-extrabold shadow-sm">
                <ShieldCheck className="h-7 w-7" />
              </div>
              <div>
                <div className="text-xs font-bold tracking-wider uppercase text-amber-400">
                  Pemerintah Provinsi Sumatera Selatan
                </div>
                <div className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                  SI-BMD ALE • BRIDA PROVINSI SUMSEL
                </div>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-2 rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300">
              <Building2 className="h-4 w-4 text-amber-400" />
              Portal Resmi Penatausahaan Persediaan BMD
            </div>
          </div>
        </header>
        <main className="flex-1 px-4 sm:px-8 py-6">{children}</main>
      </div>
    );
  }

  const reportItems = [
    {
      id: "terima",
      label: "1. Buku Penerimaan Barang",
      badge: "Terima",
      icon: ArrowDownToLine,
    },
    {
      id: "pembagian",
      label: "2. Rekap Pembagian Unit",
      badge: "TW 1",
      icon: Layers,
    },
    {
      id: "pengeluaran",
      label: "3. Buku Pengeluaran (SPPB)",
      badge: "Keluar",
      icon: ArrowUpFromLine,
    },
    {
      id: "kartu-barang",
      label: "4. Kartu Barang (Fisik)",
      badge: "Kartu Brg",
      icon: PackageCheck,
    },
    {
      id: "kartu-persediaan",
      label: "5. Kartu Persediaan (Rp)",
      badge: "Sedia Brg",
      icon: ClipboardList,
    },
    {
      id: "pakai-habis",
      label: "6. Buku Barang Pakai Habis",
      badge: "Pk Hbs",
      icon: BookOpenCheck,
    },
  ];

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900">
      {/* Mobile Backdrop */}
      {sidebarOpenMobile && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpenMobile(false)}
        />
      )}

      {/* =====================================================================
          SIDEBAR KIRI (GAYA PORTAL E-GOVERNMENT INSTANSI PEMERINTAH MODERN)
         ===================================================================== */}
      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-50 flex flex-col bg-slate-900 text-slate-100 border-r border-slate-800 shadow-xl transition-all duration-200 lg:static lg:translate-x-0",
          sidebarOpenMobile ? "translate-x-0" : "-translate-x-full",
          sidebarCollapsed ? "lg:w-20" : "w-76 xl:w-80"
        )}
      >
        {/* Top Brand / Kop Instansi Sidebar */}
        <div className="border-b-2 border-amber-500/80 bg-slate-950 px-4 py-4 flex items-center justify-between gap-3">
          <Link
            href="/"
            onClick={() => handleSheetNavigate("utama")}
            className="flex items-center gap-3 min-w-0"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 font-extrabold shadow-md">
              <ShieldCheck className="h-6 w-6" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400 truncate">
                  Pemprov Sumatera Selatan
                </div>
                <div className="text-base font-extrabold text-white tracking-tight truncate">
                  SI-BMD ALE • BRIDA
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  Penatausahaan Persediaan BMD
                </div>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpenMobile(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Menu List with Collapsible Dropdowns */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {/* MENU UTAMA */}
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <div className="px-3 pb-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Menu Utama
              </div>
            )}
            <button
              type="button"
              onClick={() => handleSheetNavigate("utama")}
              className={cn(
                "w-full flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-bold transition-all cursor-pointer",
                pathname === "/" && activeSheetNav === "utama"
                  ? "bg-emerald-700 text-white shadow-sm ring-1 ring-emerald-500/50"
                  : "text-slate-300 hover:bg-slate-800/90 hover:text-white"
              )}
              title="Dashboard & Buku Kerja Utama"
            >
              <LayoutDashboard className="h-5 w-5 shrink-0 text-amber-400" />
              {!sidebarCollapsed && (
                <div className="flex-1 text-left">
                  <div>Dashboard & Tabel Utama</div>
                  <div className="text-[11px] font-normal text-slate-300/80">
                    Input & Pembagian Cepat Excel
                  </div>
                </div>
              )}
            </button>
          </div>

          {/* DROPDOWN 1: TRANSAKSI MUTASI BARANG */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => toggleGroup("transaksi")}
              className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-amber-400/90 hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-amber-400" />
                {!sidebarCollapsed && "Pintu Transaksi BMD"}
              </span>
              {!sidebarCollapsed &&
                (openGroups.transaksi ? (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                ))}
            </button>

            {(openGroups.transaksi || sidebarCollapsed) && (
              <div
                className={cn(
                  "space-y-1",
                  !sidebarCollapsed &&
                    "pl-3 border-l-2 border-slate-800 ml-3 mt-1"
                )}
              >
                <Link
                  href="/transaksi/masuk"
                  onClick={() => setSidebarOpenMobile(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                    pathname.startsWith("/transaksi/masuk")
                      ? "bg-emerald-700 text-white font-bold shadow-xs"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  )}
                  title="Input Faktur Barang Masuk Baru"
                >
                  <ArrowDownToLine className="h-4 w-4 shrink-0 text-sky-400" />
                  {!sidebarCollapsed && (
                    <div className="flex-1 flex items-center justify-between">
                      <span>Faktur Barang Masuk</span>
                      <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                        BAST/SP
                      </span>
                    </div>
                  )}
                </Link>

                <Link
                  href="/transaksi/keluar"
                  onClick={() => setSidebarOpenMobile(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                    pathname.startsWith("/transaksi/keluar")
                      ? "bg-emerald-700 text-white font-bold shadow-xs"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  )}
                  title="Input SPPB Pengeluaran Barang"
                >
                  <ArrowUpFromLine className="h-4 w-4 shrink-0 text-amber-400" />
                  {!sidebarCollapsed && (
                    <div className="flex-1 flex items-center justify-between">
                      <span>Penyaluran Keluar</span>
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        SPPB
                      </span>
                    </div>
                  )}
                </Link>
              </div>
            )}
          </div>

          {/* DROPDOWN 2: 6 BUKU LAPORAN KEDINASAN */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => toggleGroup("laporan")}
              className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-amber-400/90 hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-amber-400" />
                {!sidebarCollapsed && "Laporan Kedinasan (6 Buku)"}
              </span>
              {!sidebarCollapsed &&
                (openGroups.laporan ? (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                ))}
            </button>

            {(openGroups.laporan || sidebarCollapsed) && (
              <div
                className={cn(
                  "space-y-1",
                  !sidebarCollapsed &&
                    "pl-3 border-l-2 border-slate-800 ml-3 mt-1"
                )}
              >
                {reportItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    (pathname === "/" || pathname === "/laporan") &&
                    activeSheetNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSheetNavigate(item.id)}
                      className={cn(
                        "w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs xl:text-sm font-semibold transition-colors cursor-pointer",
                        isActive
                          ? "bg-emerald-700 text-white font-bold shadow-xs"
                          : "text-slate-300 hover:bg-slate-800 hover:text-white"
                      )}
                      title={item.label}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-emerald-400" />
                      {!sidebarCollapsed && (
                        <div className="flex-1 flex items-center justify-between gap-1 min-w-0">
                          <span className="truncate">{item.label}</span>
                          <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-300">
                            {item.badge}
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* DROPDOWN 3: DATA MASTER & PENGATURAN SISTEM */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => toggleGroup("master")}
              className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-amber-400/90 hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-amber-400" />
                {!sidebarCollapsed && "Data Master & Sistem"}
              </span>
              {!sidebarCollapsed &&
                (openGroups.master ? (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                ))}
            </button>

            {(openGroups.master || sidebarCollapsed) && (
              <div
                className={cn(
                  "space-y-1",
                  !sidebarCollapsed &&
                    "pl-3 border-l-2 border-slate-800 ml-3 mt-1"
                )}
              >
                <button
                  type="button"
                  onClick={() => handleSheetNavigate("master")}
                  className={cn(
                    "w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs xl:text-sm font-semibold transition-colors cursor-pointer",
                    pathname === "/" && activeSheetNav === "master"
                      ? "bg-emerald-700 text-white font-bold shadow-xs"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  )}
                  title="Kelola Rekanan CV & Unit Kerja"
                >
                  <Building2 className="h-4 w-4 shrink-0 text-amber-400" />
                  {!sidebarCollapsed && (
                    <span>Data Rekanan CV & Unit</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleClearForOfficialUse}
                  disabled={isPending}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs xl:text-sm font-semibold text-rose-300 hover:bg-rose-950/70 hover:text-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                  title="Kosongkan Data Contoh (Mulai Penggunaan Resmi)"
                >
                  <Trash2 className="h-4 w-4 shrink-0 text-rose-400" />
                  {!sidebarCollapsed && (
                    <span>Kosongkan Data (Mulai Resmi)</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleResetToReference}
                  disabled={isPending}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs xl:text-sm font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                  title="Muat 18 Data Contoh Referensi Excel"
                >
                  <RotateCcw
                    className={cn(
                      "h-4 w-4 shrink-0 text-sky-400",
                      isPending && "animate-spin"
                    )}
                  />
                  {!sidebarCollapsed && (
                    <span>Muat 18 Contoh Referensi</span>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer Info Instansi di Sidebar */}
        <div className="border-t border-slate-800 bg-slate-950/90 p-3.5">
          {!sidebarCollapsed ? (
            <div className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Sistem Aktif • TA 2026
              </div>
              <div className="text-[11px] text-slate-400 leading-relaxed">
                Badan Riset dan Inovasi Daerah (BRIDA) Provinsi Sumatera Selatan
              </div>
            </div>
          ) : (
            <div className="flex justify-center">
              <span
                className="h-2.5 w-2.5 rounded-full bg-emerald-400"
                title="Sistem Aktif • TA 2026"
              />
            </div>
          )}
        </div>
      </aside>

      {/* =====================================================================
          KOLOM KANAN: TOPBAR PEMERINTAHAN MODERN + WORKSPACE UTAMA + FOOTER
         ===================================================================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOPBAR INSTANSI PEMERINTAH */}
        <header className="no-print sticky top-0 z-30 border-b border-slate-300 bg-white/95 backdrop-blur-xs shadow-xs">
          <div className="mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
            {/* Left: Sidebar Toggle + Official Agency Title */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpenMobile(true)}
                className="inline-flex lg:hidden items-center justify-center rounded-xl border border-slate-300 bg-slate-50 p-2.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                title="Buka Menu Navigasi"
              >
                <Menu className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                className="hidden lg:inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
                title={
                  sidebarCollapsed
                    ? "Perlebar Sidebar Navigasi"
                    : "Kecilkan Sidebar Navigasi"
                }
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-5 w-5" />
                ) : (
                  <PanelLeftClose className="h-5 w-5" />
                )}
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
                  <span>BRIDA PROVINSI SUMATERA SELATAN</span>
                  <span className="hidden sm:inline text-slate-300">•</span>
                  <span className="hidden sm:inline text-slate-600">
                    BIDANG PENATAUSAHAAN ASET & PERSEDIAAN BMD
                  </span>
                </div>
                <div className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  Sistem Informasi Buku Terima & Keluar Komponen Alat Listrik &
                  Elektronik (ALE)
                </div>
              </div>
            </div>

            {/* Right: Period Selector Dropdown, Export Dropdown, & User Profile Dropdown */}
            <div className="flex items-center gap-2.5 shrink-0">
              {/* Dropdown 1: Pilih Periode Semester / Tahun Anggaran */}
              <div className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => {
                    setOpenPeriodMenu((prev) => !prev);
                    setOpenExportMenu(false);
                    setOpenProfileMenu(false);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-800 hover:border-emerald-600 hover:bg-white transition-colors cursor-pointer"
                >
                  <Calendar className="h-4 w-4 text-emerald-700" />
                  <span>TA 2026 • Semester {selectedSemester === 1 ? "I" : "II"}</span>
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                </button>

                {openPeriodMenu && (
                  <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl z-50">
                    <div className="px-3 py-1.5 text-[11px] font-extrabold uppercase text-slate-400">
                      Pilih Periode Buku BMD
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSemester(1);
                        setOpenPeriodMenu(false);
                        router.push("/?semester=1&year=2026");
                      }}
                      className={cn(
                        "w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer",
                        selectedSemester === 1
                          ? "bg-emerald-50 text-emerald-900"
                          : "text-slate-700 hover:bg-slate-100"
                      )}
                    >
                      <span>Semester I — Tahun 2026</span>
                      <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[10px] text-white">
                        Aktif
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSemester(2);
                        setOpenPeriodMenu(false);
                        router.push("/?semester=2&year=2026");
                      }}
                      className={cn(
                        "w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer mt-1",
                        selectedSemester === 2
                          ? "bg-emerald-50 text-emerald-900"
                          : "text-slate-700 hover:bg-slate-100"
                      )}
                    >
                      <span>Semester II — Tahun 2026</span>
                      <span className="text-[10px] text-slate-400">Jul–Des</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Dropdown 2: Cetak & Ekspor Laporan Resmi */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setOpenExportMenu((prev) => !prev);
                    setOpenPeriodMenu(false);
                    setOpenProfileMenu(false);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-xs hover:bg-emerald-900 transition-colors cursor-pointer"
                >
                  <Download className="h-4 w-4 text-amber-300" />
                  <span>Ekspor & Cetak</span>
                  <ChevronDown className="h-4 w-4 text-emerald-200" />
                </button>

                {openExportMenu && (
                  <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl z-50 space-y-1">
                    <div className="px-3 py-1.5 text-[11px] font-extrabold uppercase text-slate-400">
                      Dokumen Laporan Resmi BRIDA
                    </div>
                    <a
                      href={`/api/export/excel?semester=${selectedSemester}&year=2026`}
                      onClick={() => setOpenExportMenu(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 transition-colors"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                        <FileSpreadsheet className="h-4 w-4" />
                      </div>
                      <div>
                        <div>Unduh Buku Excel (.xlsx)</div>
                        <div className="text-[11px] font-normal text-slate-500">
                          Lengkap 6 Sheet Format Dinas
                        </div>
                      </div>
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        setOpenExportMenu(false);
                        window.print();
                      }}
                      className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-800">
                        <Printer className="h-4 w-4" />
                      </div>
                      <div>
                        <div>Cetak Lembar Kerja / PDF</div>
                        <div className="text-[11px] font-normal text-slate-500">
                          Cetak tabel yang sedang tampil
                        </div>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Dropdown 3: Profil Pengguna / Pengurus Barang */}
              {sessionData?.user && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenProfileMenu((prev) => !prev);
                      setOpenExportMenu(false);
                      setOpenPeriodMenu(false);
                    }}
                    className="inline-flex items-center gap-2.5 rounded-xl border-2 border-slate-200 bg-white px-3 py-1.5 text-left hover:border-slate-300 transition-colors cursor-pointer"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-amber-400 font-extrabold text-xs">
                      <UserCheck className="h-4 w-4" />
                    </div>
                    <div className="hidden sm:block max-w-[150px]">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {sessionData.user.name}
                      </div>
                      <div className="text-[10px] font-semibold text-emerald-700 truncate">
                        Pengurus Barang BMD
                      </div>
                    </div>
                    <ChevronDown className="h-4 w-4 text-slate-500" />
                  </button>

                  {openProfileMenu && (
                    <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl z-50 space-y-1">
                      <div className="px-3 py-2 border-b border-slate-100">
                        <div className="text-xs font-extrabold text-slate-900">
                          {sessionData.user.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {sessionData.user.email}
                        </div>
                        <div className="mt-1 inline-block rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          BRIDA Provinsi Sumsel
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setOpenProfileMenu(false);
                          handleSheetNavigate("master");
                        }}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Settings className="h-4 w-4 text-slate-500" />
                        Pengaturan Data & Unit Kerja
                      </button>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <LogOut className="h-4 w-4 text-rose-600" />
                        Keluar dari Sistem (Logout)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* WORKSPACE UTAMA */}
        <main className="flex-1 mx-auto w-full max-w-[1920px] px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>

        {/* FOOTER RESMI INSTANSI */}
        <footer className="no-print border-t border-slate-300 bg-white py-4 text-xs sm:text-sm text-slate-600">
          <div className="mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-slate-800">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              <span>
                Pemerintah Provinsi Sumatera Selatan — Badan Riset dan Inovasi
                Daerah (BRIDA)
              </span>
            </div>
            <div className="text-slate-500 font-medium">
              SI-BMD ALE v2.0 • Sistem Penatausahaan Persediaan Barang Pakai
              Habis
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
