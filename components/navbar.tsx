"use client";

import { useState, useEffect, useRef, useTransition } from "react";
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

  // Sidebar collapsible dropdown groups (keep focused & uncluttered)
  const [openGroups, setOpenGroups] = useState<{
    transaksi: boolean;
    laporan: boolean;
    master: boolean;
  }>({
    transaksi: true,
    laporan: true,
    master: false,
  });

  // Topbar dropdown menus + click-outside ref
  const topbarDropdownRef = useRef<HTMLDivElement>(null);
  const [openExportMenu, setOpenExportMenu] = useState(false);
  const [openProfileMenu, setOpenProfileMenu] = useState(false);
  const [openPeriodMenu, setOpenPeriodMenu] = useState(false);
  const [selectedSemester, setSelectedSemester] = useState<1 | 2>(1);

  const closeAllTopMenus = () => {
    setOpenPeriodMenu(false);
    setOpenExportMenu(false);
    setOpenProfileMenu(false);
  };

  // Sync active sheet & semester from ExcelWorkbook
  useEffect(() => {
    const syncHandler = (e: Event) => {
      const custom = e as CustomEvent<{
        sheetId?: string;
        semester?: number;
      }>;
      if (custom.detail?.sheetId) {
        setActiveSheetNav(custom.detail.sheetId);
      }
      if (custom.detail?.semester === 1 || custom.detail?.semester === 2) {
        setSelectedSemester(custom.detail.semester);
      }
    };
    window.addEventListener("si-bmd-sync-state", syncHandler);
    return () => window.removeEventListener("si-bmd-sync-state", syncHandler);
  }, []);

  // Close topbar dropdowns when clicking outside or pressing Escape
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (
        topbarDropdownRef.current &&
        !topbarDropdownRef.current.contains(e.target as Node)
      ) {
        closeAllTopMenus();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeAllTopMenus();
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const toggleGroup = (key: keyof typeof openGroups) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSheetNavigate = (sheetId: string) => {
    setActiveSheetNav(sheetId);
    setSidebarOpenMobile(false);
    if (pathname === "/" || pathname === "/laporan") {
      selectWorkbookSheet(sheetId);
      window.history.replaceState(
        null,
        "",
        `/?sheet=${sheetId}&semester=${selectedSemester}&year=2026`
      );
    } else {
      router.push(
        `/?sheet=${sheetId}&semester=${selectedSemester}&year=2026`
      );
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
      <div className="min-h-screen flex flex-col bg-slate-50">
        <header className="border-b-2 border-emerald-700 bg-slate-900 text-white shadow-sm">
          <div className="mx-auto max-w-[1920px] px-4 sm:px-8 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <div className="text-[11px] font-bold tracking-wider uppercase text-emerald-400">
                  Pemerintah Provinsi Sumatera Selatan
                </div>
                <div className="text-base sm:text-lg font-bold tracking-tight text-white">
                  SI-BMD ALE • BRIDA Provinsi Sumsel
                </div>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-2 rounded-lg bg-slate-800 border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300">
              <Building2 className="h-4 w-4 text-emerald-400" />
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
      label: "1. Buku Penerimaan",
      icon: ArrowDownToLine,
    },
    {
      id: "pembagian",
      label: "2. Pembagian Unit (TW)",
      icon: Layers,
    },
    {
      id: "pengeluaran",
      label: "3. Buku Pengeluaran",
      icon: ArrowUpFromLine,
    },
    {
      id: "kartu-barang",
      label: "4. Kartu Barang",
      icon: PackageCheck,
    },
    {
      id: "kartu-persediaan",
      label: "5. Kartu Persediaan",
      icon: ClipboardList,
    },
    {
      id: "pakai-habis",
      label: "6. Buku Pakai Habis",
      icon: BookOpenCheck,
    },
  ];

  const isMainWorkbook = pathname === "/" && activeSheetNav === "utama";

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Backdrop */}
      {sidebarOpenMobile && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpenMobile(false)}
        />
      )}

      {/* =====================================================================
          SIDEBAR KIRI (PORTAL INSTANSI MODERN — RAPI & KONSISTEN)
         ===================================================================== */}
      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-50 flex flex-col bg-slate-900 text-slate-200 border-r border-slate-800 transition-all duration-200 lg:static lg:translate-x-0",
          sidebarOpenMobile ? "translate-x-0" : "-translate-x-full",
          sidebarCollapsed ? "lg:w-20" : "w-72"
        )}
      >
        {/* Kop Instansi Sidebar */}
        <div className="border-b border-slate-800 bg-slate-950/70 px-4 py-4 flex items-center justify-between gap-2.5">
          <Link
            href="/"
            onClick={() => handleSheetNavigate("utama")}
            className="flex items-center gap-3 min-w-0"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 truncate">
                  Pemprov Sumatera Selatan
                </div>
                <div className="text-sm font-extrabold text-white tracking-tight truncate">
                  SI-BMD ALE • BRIDA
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

        {/* Navigation Menu List */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {/* MENU UTAMA */}
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Menu Utama
              </div>
            )}
            <button
              type="button"
              onClick={() => handleSheetNavigate("utama")}
              className={cn(
                "w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors cursor-pointer",
                isMainWorkbook
                  ? "bg-emerald-700 text-white shadow-xs"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              )}
              title="Tabel Kerja Utama (Input & Pembagian)"
            >
              <LayoutDashboard
                className={cn(
                  "h-4 w-4 shrink-0",
                  isMainWorkbook ? "text-white" : "text-slate-400"
                )}
              />
              {!sidebarCollapsed && (
                <span className="truncate">Tabel Kerja Utama</span>
              )}
            </button>
          </div>

          {/* DROPDOWN 1: TRANSAKSI SURAT */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => toggleGroup("transaksi")}
              className="w-full flex items-center justify-between rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FolderKanban className="h-3.5 w-3.5" />
                {!sidebarCollapsed && "Transaksi Surat"}
              </span>
              {!sidebarCollapsed &&
                (openGroups.transaksi ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                ))}
            </button>

            {(openGroups.transaksi || sidebarCollapsed) && (
              <div
                className={cn(
                  "space-y-1",
                  !sidebarCollapsed &&
                    "pl-2.5 border-l border-slate-800 ml-3.5 mt-1"
                )}
              >
                <Link
                  href="/transaksi/masuk"
                  onClick={() => setSidebarOpenMobile(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    pathname.startsWith("/transaksi/masuk")
                      ? "bg-emerald-700 text-white font-semibold"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  )}
                  title="Faktur Barang Masuk (BAST/SP)"
                >
                  <ArrowDownToLine className="h-4 w-4 shrink-0 text-slate-400" />
                  {!sidebarCollapsed && <span>Faktur Barang Masuk</span>}
                </Link>

                <Link
                  href="/transaksi/keluar"
                  onClick={() => setSidebarOpenMobile(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    pathname.startsWith("/transaksi/keluar")
                      ? "bg-emerald-700 text-white font-semibold"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  )}
                  title="Penyaluran Keluar (SPPB)"
                >
                  <ArrowUpFromLine className="h-4 w-4 shrink-0 text-slate-400" />
                  {!sidebarCollapsed && <span>Penyaluran (SPPB)</span>}
                </Link>
              </div>
            )}
          </div>

          {/* DROPDOWN 2: 6 BUKU LAPORAN KEDINASAN */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => toggleGroup("laporan")}
              className="w-full flex items-center justify-between rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FileCheck2 className="h-3.5 w-3.5" />
                {!sidebarCollapsed && "6 Buku Laporan"}
              </span>
              {!sidebarCollapsed &&
                (openGroups.laporan ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                ))}
            </button>

            {(openGroups.laporan || sidebarCollapsed) && (
              <div
                className={cn(
                  "space-y-1",
                  !sidebarCollapsed &&
                    "pl-2.5 border-l border-slate-800 ml-3.5 mt-1"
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
                        "w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors cursor-pointer",
                        isActive
                          ? "bg-emerald-700 text-white font-semibold"
                          : "text-slate-300 hover:bg-slate-800 hover:text-white"
                      )}
                      title={item.label}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-white" : "text-slate-400"
                        )}
                      />
                      {!sidebarCollapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* DROPDOWN 3: PENGATURAN & DATA MASTER */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => toggleGroup("master")}
              className="w-full flex items-center justify-between rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Settings className="h-3.5 w-3.5" />
                {!sidebarCollapsed && "Pengaturan & Data"}
              </span>
              {!sidebarCollapsed &&
                (openGroups.master ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                ))}
            </button>

            {(openGroups.master || sidebarCollapsed) && (
              <div
                className={cn(
                  "space-y-1",
                  !sidebarCollapsed &&
                    "pl-2.5 border-l border-slate-800 ml-3.5 mt-1"
                )}
              >
                <button
                  type="button"
                  onClick={() => handleSheetNavigate("master")}
                  className={cn(
                    "w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors cursor-pointer",
                    pathname === "/" && activeSheetNav === "master"
                      ? "bg-emerald-700 text-white font-semibold"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  )}
                  title="Data CV & Unit Kerja"
                >
                  <Building2 className="h-4 w-4 shrink-0 text-slate-400" />
                  {!sidebarCollapsed && <span>Data CV & Unit Kerja</span>}
                </button>

                <button
                  type="button"
                  onClick={handleClearForOfficialUse}
                  disabled={isPending}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-300 hover:bg-rose-950/60 hover:text-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                  title="Kosongkan Data Contoh (Mulai Resmi)"
                >
                  <Trash2 className="h-4 w-4 shrink-0 text-rose-400" />
                  {!sidebarCollapsed && <span>Kosongkan Data Awal</span>}
                </button>

                <button
                  type="button"
                  onClick={handleResetToReference}
                  disabled={isPending}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                  title="Muat 18 Contoh Referensi Excel"
                >
                  <RotateCcw
                    className={cn(
                      "h-4 w-4 shrink-0 text-slate-400",
                      isPending && "animate-spin"
                    )}
                  />
                  {!sidebarCollapsed && <span>Muat Data Contoh</span>}
                </button>
              </div>
            )}
          </div>
        </nav>

        {/* Footer Info Instansi di Sidebar */}
        <div className="border-t border-slate-800 bg-slate-950/60 p-3.5">
          {!sidebarCollapsed ? (
            <div className="px-1 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Sistem Aktif • TA 2026
              </div>
              <div className="text-[11px] text-slate-400">
                BRIDA Provinsi Sumatera Selatan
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
          KOLOM KANAN: TOPBAR RINGKAS + WORKSPACE UTAMA + FOOTER
         ===================================================================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOPBAR KEDINASAN */}
        <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
          <div className="mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
            {/* Left: Sidebar Toggle + Clean Breadcrumb */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpenMobile(true)}
                className="inline-flex lg:hidden items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
                title="Buka Menu Navigasi"
              >
                <Menu className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                className="hidden lg:inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
                title={
                  sidebarCollapsed
                    ? "Perlebar Sidebar"
                    : "Kecilkan Sidebar"
                }
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>

              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  BRIDA Provinsi Sumatera Selatan
                </div>
                <div className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  Penatausahaan Persediaan Komponen Alat Listrik & Elektronik
                </div>
              </div>
            </div>

            {/* Right: 3 Dropdowns (Periode, Ekspor/Cetak, Profil Pejabat) */}
            <div
              ref={topbarDropdownRef}
              className="flex items-center gap-2 shrink-0"
            >
              {/* Dropdown 1: Periode */}
              <div className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => {
                    const next = !openPeriodMenu;
                    closeAllTopMenus();
                    setOpenPeriodMenu(next);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <Calendar className="h-4 w-4 text-emerald-700" />
                  <span>
                    TA 2026 • Semester {selectedSemester === 1 ? "I" : "II"}
                  </span>
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                </button>

                {openPeriodMenu && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg z-50">
                    <div className="px-3 py-1.5 text-[11px] font-bold uppercase text-slate-400">
                      Periode Anggaran
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSemester(1);
                        setOpenPeriodMenu(false);
                        router.push("/?semester=1&year=2026");
                      }}
                      className={cn(
                        "w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer",
                        selectedSemester === 1
                          ? "bg-emerald-50 text-emerald-800"
                          : "text-slate-700 hover:bg-slate-50"
                      )}
                    >
                      <span>Semester I — 2026</span>
                      <span className="text-[11px] text-slate-500">Jan–Jun</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSemester(2);
                        setOpenPeriodMenu(false);
                        router.push("/?semester=2&year=2026");
                      }}
                      className={cn(
                        "w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer",
                        selectedSemester === 2
                          ? "bg-emerald-50 text-emerald-800"
                          : "text-slate-700 hover:bg-slate-50"
                      )}
                    >
                      <span>Semester II — 2026</span>
                      <span className="text-[11px] text-slate-500">Jul–Des</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Dropdown 2: Ekspor & Cetak */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    const next = !openExportMenu;
                    closeAllTopMenus();
                    setOpenExportMenu(next);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>Ekspor</span>
                  <ChevronDown className="h-4 w-4 text-emerald-100" />
                </button>

                {openExportMenu && (
                  <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg z-50 space-y-0.5">
                    <a
                      href={`/api/export/excel?semester=${selectedSemester}&year=2026`}
                      onClick={() => setOpenExportMenu(false)}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 transition-colors"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-emerald-700 shrink-0" />
                      <div>
                        <div>Download Excel (.xlsx)</div>
                        <div className="text-[11px] font-normal text-slate-500">
                          Lengkap 6 Sheet Laporan
                        </div>
                      </div>
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        setOpenExportMenu(false);
                        window.print();
                      }}
                      className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <Printer className="h-4 w-4 text-slate-600 shrink-0" />
                      <div>
                        <div>Cetak Halaman / PDF</div>
                        <div className="text-[11px] font-normal text-slate-500">
                          Cetak tabel yang aktif
                        </div>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Dropdown 3: Profil Pengguna */}
              {sessionData?.user && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !openProfileMenu;
                      closeAllTopMenus();
                      setOpenProfileMenu(next);
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white">
                      <UserCheck className="h-3.5 w-3.5" />
                    </div>
                    <span className="hidden sm:inline text-xs font-bold text-slate-800 max-w-[140px] truncate">
                      {sessionData.user.name}
                    </span>
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  </button>

                  {openProfileMenu && (
                    <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg z-50 space-y-0.5">
                      <div className="px-3 py-2 border-b border-slate-100">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {sessionData.user.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {sessionData.user.email}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setOpenProfileMenu(false);
                          handleSheetNavigate("master");
                        }}
                        className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Settings className="h-4 w-4 text-slate-500" />
                        Pengaturan & Data Master
                      </button>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <LogOut className="h-4 w-4 text-rose-600" />
                        Keluar (Logout)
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
        <footer className="no-print border-t border-slate-200 bg-white py-3.5 text-xs text-slate-500">
          <div className="mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span className="font-semibold text-slate-700">
              BRIDA Provinsi Sumatera Selatan — Penatausahaan Persediaan BMD
            </span>
            <span>SI-BMD ALE • Komponen Alat Listrik & Elektronik</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
