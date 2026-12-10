"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpenCheck,
  Building2,
  Calendar,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Download,
  FileCheck2,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  PackagePlus,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { signOut, useSession } from "@/lib/auth-client";

export function selectReportBook(bookId: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("si-bmd-select-book", { detail: { bookId } })
    );
  }
}

export function Navbar({ children }: { children?: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: sessionData } = useSession();
  const isLoginPage = pathname.startsWith("/login");

  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [reportsOpen, setReportsOpen] = useState(true);
  const [activeBookNav, setActiveBookNav] = useState<string>("terima");
  const [selectedSemester, setSelectedSemester] = useState<1 | 2>(1);

  const topbarDropdownRef = useRef<HTMLDivElement>(null);
  const [openPeriodMenu, setOpenPeriodMenu] = useState(false);
  const [openProfileMenu, setOpenProfileMenu] = useState(false);

  const closeAllTopMenus = () => {
    setOpenPeriodMenu(false);
    setOpenProfileMenu(false);
  };

  useEffect(() => {
    const syncHandler = (e: Event) => {
      const custom = e as CustomEvent<{
        bookId?: string;
        semester?: number;
      }>;
      if (custom.detail?.bookId) {
        setActiveBookNav(custom.detail.bookId);
      }
      if (custom.detail?.semester === 1 || custom.detail?.semester === 2) {
        setSelectedSemester(custom.detail.semester);
      }
    };
    window.addEventListener("si-bmd-sync-state", syncHandler);
    return () => window.removeEventListener("si-bmd-sync-state", syncHandler);
  }, []);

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

  const periodSuffix = `semester=${selectedSemester}&year=2026`;

  const handleBookNavigate = (bookId: string) => {
    setActiveBookNav(bookId);
    setSidebarOpenMobile(false);
    if (pathname.startsWith("/laporan")) {
      selectReportBook(bookId);
      window.history.replaceState(
        null,
        "",
        `/laporan?book=${bookId}&${periodSuffix}`
      );
    } else {
      router.push(`/laporan?book=${bookId}&${periodSuffix}`);
    }
  };

  const handlePeriodChange = (sem: 1 | 2) => {
    setSelectedSemester(sem);
    setOpenPeriodMenu(false);
    const nextSuffix = `semester=${sem}&year=2026`;
    if (pathname.startsWith("/laporan")) {
      router.push(`/laporan?book=${activeBookNav}&${nextSuffix}`);
    } else if (pathname.startsWith("/input")) {
      router.push(`/input?${nextSuffix}`);
    } else if (pathname.startsWith("/pengaturan")) {
      router.push(`/pengaturan?${nextSuffix}`);
    } else {
      router.push(`/?${nextSuffix}`);
    }
  };

  const handleLogout = async () => {
    setOpenProfileMenu(false);
    await signOut();
    toast.success("Berhasil keluar dari sistem SI-BMD ALE.");
    router.push("/login");
    router.refresh();
  };

  // Government Portal Header on /login
  if (isLoginPage) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F4F6F8]">
        <header className="border-b-4 border-amber-500 bg-[#0B2545] text-white shadow-sm">
          <div className="mx-auto max-w-[1920px] px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-[#0B2545] shadow-xs">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <div className="text-[11px] font-bold tracking-wider uppercase text-amber-400">
                  Pemerintah Provinsi Sumatera Selatan
                </div>
                <div className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                  SI-BMD ALE • BRIDA Provinsi Sumsel
                </div>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-2 rounded-xl bg-white/10 border border-white/15 px-3.5 py-2 text-xs font-semibold text-slate-200">
              <Building2 className="h-4 w-4 text-amber-400" />
              Portal Resmi Penatausahaan Persediaan BMD
            </div>
          </div>
        </header>
        <main className="flex-1 px-4 sm:px-8 py-6">{children}</main>
      </div>
    );
  }

  const reportBooks = [
    { id: "terima", label: "1. Buku Penerimaan", icon: ArrowDownToLine },
    { id: "pembagian", label: "2. Pembagian Unit (TW)", icon: Layers },
    { id: "pengeluaran", label: "3. Buku Pengeluaran", icon: ArrowUpFromLine },
    { id: "kartu-barang", label: "4. Kartu Barang", icon: PackageCheck },
    {
      id: "kartu-persediaan",
      label: "5. Kartu Persediaan",
      icon: ClipboardList,
    },
    { id: "pakai-habis", label: "6. Buku Pakai Habis", icon: BookOpenCheck },
  ];

  const isHome = pathname === "/";
  const isInput =
    pathname.startsWith("/input") || pathname.startsWith("/transaksi");
  const isLaporan = pathname.startsWith("/laporan");
  const isPengaturan = pathname.startsWith("/pengaturan");

  return (
    <div className="min-h-screen flex bg-[#F4F6F8] text-slate-900">
      {/* Mobile Drawer Backdrop */}
      {sidebarOpenMobile && (
        <div
          className="fixed inset-0 z-40 bg-[#0B2545]/60 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpenMobile(false)}
        />
      )}

      {/* =====================================================================
          SIDEBAR KIRI: DEEP GOV NAVY (#0B2545), 4 DESTINASI JELAS
         ===================================================================== */}
      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-50 flex flex-col bg-[#0B2545] text-slate-100 border-r border-slate-800/70 transition-all duration-200 lg:sticky lg:top-0 lg:bottom-auto lg:h-screen lg:shrink-0 lg:translate-x-0",
          sidebarOpenMobile ? "translate-x-0" : "-translate-x-full",
          sidebarCollapsed ? "lg:w-20" : "w-72"
        )}
      >
        {/* Brand Header with Amber Official Accent */}
        <div className="shrink-0 border-b-2 border-amber-500/80 bg-[#081C35] px-4 py-4 flex items-center justify-between gap-2.5">
          <Link
            href={`/?${periodSuffix}`}
            onClick={() => setSidebarOpenMobile(false)}
            className="flex items-center gap-3 min-w-0"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-[#0B2545] shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 truncate">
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
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 4 Navigation Entries */}
        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-2">
          {/* 1. Beranda */}
          <Link
            href={`/?${periodSuffix}`}
            onClick={() => setSidebarOpenMobile(false)}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-bold transition-colors",
              isHome
                ? "bg-[#047857] text-white shadow-xs"
                : "text-slate-200 hover:bg-white/10 hover:text-white"
            )}
            title="Beranda (Ringkasan & Daftar Barang)"
          >
            <LayoutDashboard className="h-5 w-5 shrink-0" />
            {!sidebarCollapsed && <span>1. Beranda</span>}
          </Link>

          {/* 2. Input Data Terpadu (Highlighted Primary Action) */}
          <Link
            href={`/input?${periodSuffix}`}
            onClick={() => setSidebarOpenMobile(false)}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-extrabold transition-colors border",
              isInput
                ? "bg-[#047857] text-white border-emerald-400/50 shadow-xs"
                : "bg-white/10 text-amber-300 border-amber-400/30 hover:bg-white/15 hover:text-white"
            )}
            title="Input Data Terpadu (Masuk + Pembagian Unit)"
          >
            <PackagePlus className="h-5 w-5 shrink-0" />
            {!sidebarCollapsed && <span>2. Input Data Terpadu</span>}
          </Link>

          {/* 3. 6 Buku Laporan (Collapsible Dropdown) */}
          <div className="pt-1 space-y-1">
            <button
              type="button"
              onClick={() => {
                if (sidebarCollapsed) {
                  handleBookNavigate("terima");
                } else {
                  setReportsOpen((prev) => !prev);
                }
              }}
              className={cn(
                "w-full flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-bold transition-colors cursor-pointer",
                isLaporan
                  ? "bg-white/15 text-white"
                  : "text-slate-200 hover:bg-white/10 hover:text-white"
              )}
              title="6 Buku Laporan Kedinasan"
            >
              <span className="flex items-center gap-3">
                <FileCheck2 className="h-5 w-5 shrink-0 text-amber-400" />
                {!sidebarCollapsed && <span>3. 6 Buku Laporan</span>}
              </span>
              {!sidebarCollapsed &&
                (reportsOpen ? (
                  <ChevronDown className="h-4 w-4 text-slate-300" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                ))}
            </button>

            {(reportsOpen || sidebarCollapsed) && (
              <div
                className={cn(
                  "space-y-1",
                  !sidebarCollapsed &&
                    "pl-2.5 border-l border-white/15 ml-4 mt-1"
                )}
              >
                {reportBooks.map((book) => {
                  const Icon = book.icon;
                  const isActiveBook = isLaporan && activeBookNav === book.id;
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => handleBookNavigate(book.id)}
                      className={cn(
                        "w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer",
                        isActiveBook
                          ? "bg-[#047857] text-white font-bold shadow-2xs"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      )}
                      title={book.label}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!sidebarCollapsed && (
                        <span className="truncate">{book.label}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Pengaturan */}
          <Link
            href={`/pengaturan?${periodSuffix}`}
            onClick={() => setSidebarOpenMobile(false)}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-bold transition-colors",
              isPengaturan
                ? "bg-[#047857] text-white shadow-xs"
                : "text-slate-200 hover:bg-white/10 hover:text-white"
            )}
            title="Pengaturan Akun, Master Data, & Reset Data"
          >
            <Settings className="h-5 w-5 shrink-0" />
            {!sidebarCollapsed && <span>4. Pengaturan</span>}
          </Link>
        </nav>

        {/* Footer Info Instansi Sidebar */}
        <div className="shrink-0 border-t border-white/10 bg-[#081C35] p-3.5">
          {!sidebarCollapsed ? (
            <div className="px-1 space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Sistem Aktif • TA 2026
              </div>
              <div className="text-[11px] text-slate-300">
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
          KOLOM KANAN: TOPBAR PUTIH RESMI + WORKSPACE + FOOTER
         ===================================================================== */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white shadow-2xs">
          <div className="mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
            {/* Left: Sidebar Toggle + Official Agency Title */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpenMobile(true)}
                className="inline-flex lg:hidden items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
                title="Buka Menu Navigasi"
              >
                <Menu className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                className="hidden lg:inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
                title={sidebarCollapsed ? "Perlebar Menu" : "Kecilkan Menu"}
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>

              <div className="min-w-0">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#047857]">
                  BRIDA Provinsi Sumatera Selatan
                </div>
                <div className="text-sm sm:text-base font-extrabold text-[#0B2545] truncate">
                  SI-BMD ALE • Penatausahaan Persediaan Barang Pakai Habis
                </div>
              </div>
            </div>

            {/* Right: Period Selector, Direct 1-Click Excel Download, & User Profile */}
            <div
              ref={topbarDropdownRef}
              className="flex items-center gap-2 sm:gap-2.5 shrink-0"
            >
              {/* Period Selector */}
              <div className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => {
                    const next = !openPeriodMenu;
                    closeAllTopMenus();
                    setOpenPeriodMenu(next);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <Calendar className="h-4 w-4 text-[#047857]" />
                  <span>
                    Semester {selectedSemester === 1 ? "I" : "II"} 2026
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
                      onClick={() => handlePeriodChange(1)}
                      className={cn(
                        "w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer",
                        selectedSemester === 1
                          ? "bg-emerald-50 text-[#047857]"
                          : "text-slate-700 hover:bg-slate-50"
                      )}
                    >
                      <span>Semester I — 2026</span>
                      <span className="text-[11px] text-slate-400">Jan–Jun</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePeriodChange(2)}
                      className={cn(
                        "w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer",
                        selectedSemester === 2
                          ? "bg-emerald-50 text-[#047857]"
                          : "text-slate-700 hover:bg-slate-50"
                      )}
                    >
                      <span>Semester II — 2026</span>
                      <span className="text-[11px] text-slate-400">Jul–Des</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Direct 1-Click Export Excel */}
              <a
                href={`/api/export/excel?${periodSuffix}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#047857] px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-emerald-800 transition-colors shadow-2xs"
              >
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Unduh Excel (.xlsx)</span>
                <span className="sm:hidden">Excel</span>
              </a>

              {/* User Profile Dropdown */}
              {sessionData?.user && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !openProfileMenu;
                      closeAllTopMenus();
                      setOpenProfileMenu(next);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0B2545] text-amber-400">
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

                      <Link
                        href={`/pengaturan?${periodSuffix}`}
                        onClick={() => setOpenProfileMenu(false)}
                        className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Settings className="h-4 w-4 text-slate-500" />
                        Pengaturan Akun & Master Data
                      </Link>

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

        {/* FOOTER RESMI */}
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
