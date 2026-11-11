"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  Download,
  Check,
  Building2,
  Truck,
  FileText,
  Filter,
  RotateCcw,
  ChevronDown,
  ShieldCheck,
  ArrowDownToLine,
  ArrowUpFromLine,
} from "lucide-react";
import { toast } from "sonner";
import type {
  FullInventoryReport,
  ItemStockSummary,
} from "@/lib/services/inventory";
import {
  saveQuickSpreadsheetRowAction,
  deleteItemCascadeAction,
  updateReceiptHeaderAction,
  deleteIncomingReceiptAction,
  updateIncomingItemRowAction,
  deleteIncomingItemRowAction,
  updateShipmentHeaderAction,
  deleteOutgoingShipmentAction,
  saveVendorAction,
  deleteVendorAction,
  saveWorkUnitAction,
  deleteWorkUnitAction,
} from "@/lib/actions/crud";
import {
  resetDatabaseToInitialExcelAction,
  clearAllDataForOfficialUseAction,
} from "@/lib/actions/transactions";
import { formatDateId, formatRupiah, formatNumber } from "@/lib/utils";

const WORKBOOK_SHEETS = [
  {
    id: "utama",
    shortTitle: "1. Tabel Kerja Utama (Input & Bagi)",
    desc: "Tambah/Ubah Barang, Jumlah Masuk, & Pembagian ke Unit",
  },
  {
    id: "terima",
    shortTitle: "2. Sheet: Terima",
    desc: "Buku Penerimaan Barang (Faktur & BAST)",
  },
  {
    id: "pembagian",
    shortTitle: "3. Sheet: Pembagian TW 1",
    desc: "Rekap Pembagian Barang & Rupiah ke 3 Unit",
  },
  {
    id: "pengeluaran",
    shortTitle: "4. Sheet: Pengeluaran 1 & 3",
    desc: "Buku Pengeluaran Barang (SPPB per Unit)",
  },
  {
    id: "kartu-barang",
    shortTitle: "5. Sheet: Kartu Brg",
    desc: "Kartu Kendali Stok Fisik Barang",
  },
  {
    id: "kartu-persediaan",
    shortTitle: "6. Sheet: Kartu Sedia Brg",
    desc: "Kartu Persediaan Barang & Nilai Rupiah",
  },
  {
    id: "pakai-habis",
    shortTitle: "7. Sheet: Bk Brg Pk Hbs",
    desc: "Buku Barang Pakai Habis (Masuk & Keluar)",
  },
  {
    id: "master",
    shortTitle: "8. Data CV, Unit & Reset",
    desc: "Kelola CV, Unit Penerima, & Kosongkan Data Contoh",
  },
] as const;

export type SheetId = (typeof WORKBOOK_SHEETS)[number]["id"];

const UNIT_OPTIONS = ["Buah", "Meter", "Set", "Btg", "Bks", "Kotak", "Roll", "Unit"];

function toInputDate(dateVal: Date | string | null | undefined): string {
  if (!dateVal) return "2026-03-12";
  const d = typeof dateVal === "string" ? new Date(dateVal) : dateVal;
  if (Number.isNaN(d.getTime())) return "2026-03-12";
  return d.toISOString().slice(0, 10);
}

export function ExcelWorkbook({
  report,
  initialSheet = "utama",
}: {
  report: FullInventoryReport;
  initialSheet?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const validSheet = WORKBOOK_SHEETS.some((s) => s.id === initialSheet)
    ? (initialSheet as SheetId)
    : "utama";

  const [activeSheet, setActiveSheet] = useState<SheetId>(validSheet);
  const [prevInitialSheet, setPrevInitialSheet] = useState<SheetId>(validSheet);
  if (validSheet !== prevInitialSheet) {
    setPrevInitialSheet(validSheet);
    setActiveSheet(validSheet);
  }

  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<{ sheetId?: string }>;
      const nextId = customEvent.detail?.sheetId;
      if (nextId && WORKBOOK_SHEETS.some((s) => s.id === nextId)) {
        setActiveSheet(nextId as SheetId);
      }
    };
    window.addEventListener("si-bmd-select-sheet", handler);
    return () => window.removeEventListener("si-bmd-select-sheet", handler);
  }, []);

  // State for Inline Row Editing / Adding in Main Table
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [isAddingNewRow, setIsAddingNewRow] = useState(false);
  const [rowForm, setRowForm] = useState({
    name: "",
    specification: "",
    manufactureYear: 2026,
    unit: "Buah",
    unitPrice: 0,
    incomingQty: 1,
    qtyBrida: 1,
    qtySstp: 0,
    qtyKrs: 0,
  });

  // State for Editing Receipt Document Header (Faktur, BAST, SP)
  const primaryReceipt = report.master.receipts[0];
  const [editingReceiptId, setEditingReceiptId] = useState<string | null>(null);
  const [receiptForm, setReceiptForm] = useState({
    receiptId: primaryReceipt?.id ?? "",
    receiptDate: toInputDate(primaryReceipt?.receiptDate),
    vendorId: primaryReceipt?.vendorId ?? report.master.vendors[0]?.id ?? "",
    invoiceNo: primaryReceipt?.invoiceNo ?? "08/SJ/III/2026",
    invoiceDate: toInputDate(primaryReceipt?.invoiceDate),
    bastNo: primaryReceipt?.bastNo ?? "61/BA/STP/BRIDA/2026",
    bastDate: toInputDate(primaryReceipt?.bastDate),
    orderNo: primaryReceipt?.orderNo ?? "59/PES/BRIDA/2026",
    orderDate: toInputDate(primaryReceipt?.orderDate),
    notes: primaryReceipt?.notes ?? "",
  });

  // State for Editing Individual Incoming Row in Sheet "Terima"
  const [editingIncomingRowId, setEditingIncomingRowId] = useState<
    string | null
  >(null);
  const [incRowForm, setIncRowForm] = useState({
    quantity: 1,
    unitPrice: 0,
  });

  // State for Editing Shipment Header (SPPB) in Sheet "Pengeluaran"
  const [editingShipmentId, setEditingShipmentId] = useState<string | null>(
    null
  );
  const [shipmentForm, setShipmentForm] = useState({
    shipmentId: "",
    shipmentDate: "2026-03-16",
    sppbNo: "",
    sppbDate: "2026-03-16",
    workUnitId: "",
    deliveryDate: "2026-03-17",
    recipientName: "",
    notes: "",
  });

  // State for Filter on Kartu Barang & Kartu Persediaan
  const [selectedItemId, setSelectedItemId] = useState<string>("ALL");
  const [hideZeroOutgoing, setHideZeroOutgoing] = useState<boolean>(false);

  // State for Master Data CRUD (Vendors & Work Units)
  const [editingVendorId, setEditingVendorId] = useState<string | null>(null);
  const [vendorForm, setVendorForm] = useState({
    id: "",
    name: "",
    address: "Palembang",
    phone: "-",
  });

  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [unitForm, setUnitForm] = useState({
    id: "",
    name: "",
    fullName: "",
    alias: "",
  });

  const startEditRow = (item: ItemStockSummary) => {
    setIsAddingNewRow(false);
    setEditingItemId(item.itemId);
    setRowForm({
      name: item.name,
      specification: item.specification,
      manufactureYear: item.manufactureYear,
      unit: item.unit,
      unitPrice: item.unitPrice,
      incomingQty: item.incomingQty,
      qtyBrida: item.qtyBrida,
      qtySstp: item.qtySstp,
      qtyKrs: item.qtyKrs,
    });
  };

  const startAddNewRow = () => {
    setEditingItemId(null);
    setIsAddingNewRow(true);
    setRowForm({
      name: "",
      specification: "",
      manufactureYear: report.budgetYear,
      unit: "Buah",
      unitPrice: 25000,
      incomingQty: 1,
      qtyBrida: 1,
      qtySstp: 0,
      qtyKrs: 0,
    });
  };

  const handleSaveRow = (itemId?: string) => {
    const totalOut =
      Number(rowForm.qtyBrida) +
      Number(rowForm.qtySstp) +
      Number(rowForm.qtyKrs);
    if (totalOut > Number(rowForm.incomingQty)) {
      toast.error(
        `Jumlah pembagian (${totalOut}) melebihi Barang Masuk (${rowForm.incomingQty})! Silakan sesuaikan angkanya.`
      );
      return;
    }

    startTransition(async () => {
      const res = await saveQuickSpreadsheetRowAction({
        itemId,
        ...rowForm,
        semester: report.semester,
        budgetYear: report.budgetYear,
      });
      if (res.success) {
        toast.success(res.message);
        setEditingItemId(null);
        setIsAddingNewRow(false);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  const handleDeleteItem = (item: ItemStockSummary) => {
    if (
      !window.confirm(
        `Hapus barang "${item.name}" dari daftar beserta seluruh riwayat laporannya?`
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await deleteItemCascadeAction(item.itemId);
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  const handleSaveReceiptHeader = () => {
    startTransition(async () => {
      const res = await updateReceiptHeaderAction({
        ...receiptForm,
        semester: report.semester,
        budgetYear: report.budgetYear,
      });
      if (res.success) {
        toast.success(res.message);
        setEditingReceiptId(null);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  const handleClearForOfficialUse = () => {
    if (
      !window.confirm(
        "KOSONGKAN DATA CONTOH (MULAI PENGGUNAAN RESMI):\n\nApakah Bapak yakin ingin menghapus seluruh 18 barang contoh & riwayat transaksinya agar tabel menjadi kosong (0 barang) dan siap diisi data resmi yang baru?\n\n(Daftar Unit Kerja BRIDA, SSTP, dan KRS tetap tersimpan)"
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

  const handleLoadReferenceData = () => {
    if (
      !window.confirm(
        "MUAT DATA CONTOH REFERENSI EXCEL:\n\nApakah Bapak ingin menampilkan kembali 18 barang contoh dari Buku Excel Semester I (Total Rp 7.516.000) sebagai bahan referensi?"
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

  const isSeedReferenceLoaded =
    report.master.receipts.some((r) => r.id === "receipt-sativa-2026-01") ||
    report.stockSummaries.some((i) => i.itemId.startsWith("item-ale-0"));

  const handleSaveIncomingItemRow = (incomingItemId: string) => {
    startTransition(async () => {
      const res = await updateIncomingItemRowAction({
        incomingItemId,
        quantity: incRowForm.quantity,
        unitPrice: incRowForm.unitPrice,
      });
      if (res.success) {
        toast.success(res.message);
        setEditingIncomingRowId(null);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  const handleDeleteIncomingItemRow = (id: string, itemName: string) => {
    if (!window.confirm(`Hapus baris penerimaan "${itemName}" ini?`)) return;
    startTransition(async () => {
      const res = await deleteIncomingItemRowAction(id);
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  const handleSaveShipmentHeader = () => {
    startTransition(async () => {
      const res = await updateShipmentHeaderAction(shipmentForm);
      if (res.success) {
        toast.success(res.message);
        setEditingShipmentId(null);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  const filteredMutations =
    selectedItemId === "ALL"
      ? report.allItemMutations
      : report.allItemMutations.filter((m) => m.itemId === selectedItemId);

  const filteredStockSummaries =
    selectedItemId === "ALL"
      ? report.stockSummaries
      : report.stockSummaries.filter((s) => s.itemId === selectedItemId);

  const currentSheetMeta =
    WORKBOOK_SHEETS.find((s) => s.id === activeSheet) ?? WORKBOOK_SHEETS[0];

  return (
    <div className="space-y-6">
      {/* =====================================================================
          BANNER PORTAL INSTANSI PEMERINTAH MODERN (KOP E-GOV BRIDA SUMSEL)
         ===================================================================== */}
      <div className="no-print rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950 text-white p-5 sm:p-6 shadow-md">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-400">
              <ShieldCheck className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/20 border border-amber-400/30 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                <span>Portal E-BMD Pemerintah Provinsi Sumatera Selatan</span>
                <span>•</span>
                <span>
                  Semester {report.semester === 1 ? "I" : "II"} TA{" "}
                  {report.budgetYear}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl xl:text-2xl font-extrabold tracking-tight text-white">
                {currentSheetMeta.shortTitle}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300">
                {currentSheetMeta.desc} — Badan Riset dan Inovasi Daerah (BRIDA)
                Provinsi Sumatera Selatan
              </p>
            </div>
          </div>

          {/* Quick Action & Dropdown Pilihan Lembar Kerja */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <select
                value={activeSheet}
                onChange={(e) => setActiveSheet(e.target.value as SheetId)}
                aria-label="Pilih Lembar Kerja Buku BMD"
                className="appearance-none rounded-xl border-2 border-amber-400/60 bg-slate-800/90 pl-4 pr-10 py-2.5 text-xs sm:text-sm font-extrabold text-amber-300 hover:border-amber-400 focus:outline-none cursor-pointer"
              >
                {WORKBOOK_SHEETS.map((s) => (
                  <option
                    key={s.id}
                    value={s.id}
                    className="bg-slate-900 text-white font-bold"
                  >
                    📂 {s.shortTitle}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-amber-300" />
            </div>

            <Link
              href="/transaksi/masuk"
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-sky-500 transition-colors"
            >
              <ArrowDownToLine className="h-4 w-4" />+ Faktur Masuk
            </Link>

            <Link
              href="/transaksi/keluar"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <ArrowUpFromLine className="h-4 w-4" />+ SPPB Keluar
            </Link>
          </div>
        </div>
      </div>

      {/* =====================================================================
          BAGIAN 1: KARTU INDIKATOR KINERJA PERSEDIAAN (GAYA DASHBOARD E-GOV)
         ===================================================================== */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-blue-700 bg-white p-5 shadow-xs">
          <div className="text-xs font-extrabold uppercase tracking-wider text-blue-800">
            1. Total Nilai Barang Masuk
          </div>
          <div className="mt-2 text-2xl xl:text-3xl font-extrabold text-slate-900">
            {formatRupiah(report.metrics.totalIncomingValue)}
          </div>
          <div className="mt-1.5 text-xs sm:text-sm font-medium text-slate-600">
            {report.metrics.totalItemsCount} Jenis Barang (
            {formatNumber(report.metrics.totalIncomingQty)} satuan)
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-amber-600 bg-white p-5 shadow-xs">
          <div className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
            2. Penyaluran BRIDA Sumsel
          </div>
          <div className="mt-2 text-2xl xl:text-3xl font-extrabold text-slate-900">
            {formatRupiah(report.metrics.bridaValue)}
          </div>
          <div className="mt-1.5 text-xs sm:text-sm font-medium text-slate-600">
            Kantor Induk BRIDA Provinsi Sumsel
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-emerald-700 bg-white p-5 shadow-xs">
          <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
            3. Penyaluran UPTB SSTP & KRS
          </div>
          <div className="mt-2 text-base xl:text-lg font-extrabold text-slate-900">
            SSTP: {formatRupiah(report.metrics.sstpValue)}
          </div>
          <div className="text-base xl:text-lg font-extrabold text-slate-900">
            KRS: {formatRupiah(report.metrics.krsValue)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-slate-800 bg-white p-5 shadow-xs">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
            4. Sisa Stok Gudang Aktif
          </div>
          <div className="mt-2 text-2xl xl:text-3xl font-extrabold text-emerald-700">
            {formatNumber(report.metrics.totalRemainingQty)} Satuan
          </div>
          <div className="mt-1.5 text-xs sm:text-sm font-semibold text-slate-600">
            Nilai Sisa: {formatRupiah(report.metrics.totalRemainingValue)}
          </div>
        </div>
      </div>

      {/* =====================================================================
          BAGIAN 2: TAB SHEET CEPAT (TERINTEGRASI DENGAN SIDEBAR KIRI)
         ===================================================================== */}
      <div className="no-print rounded-2xl border border-slate-300 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {WORKBOOK_SHEETS.map((sheet) => {
            const isActive = activeSheet === sheet.id;
            return (
              <button
                key={sheet.id}
                type="button"
                onClick={() => setActiveSheet(sheet.id)}
                className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-extrabold transition-all cursor-pointer border ${
                  isActive
                    ? "border-slate-900 bg-slate-900 text-amber-400 shadow-xs"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400 hover:bg-slate-100"
                }`}
              >
                {sheet.shortTitle}
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          ISI LEMBAR KERJA (WORKBOOK CONTENT)
         ===================================================================== */}
      <div className="rounded-2xl border-2 border-slate-300 bg-white p-5 sm:p-7 xl:p-9 shadow-sm">
        {/* ===================================================================
            SHEET 1: TABEL UTAMA (INPUT, EDIT LANGSUNG, & PEMBAGIAN BARANG)
           =================================================================== */}
        {activeSheet === "utama" && (
          <div className="space-y-6">
            {/* Banner Mode Data Contoh Referensi vs Mode Resmi */}
            {isSeedReferenceLoaded && (
              <div className="no-print rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
                <div className="space-y-1">
                  <div className="text-sm sm:text-base font-extrabold text-amber-950 flex items-center gap-2">
                    📌 Saat Ini Menampilkan 18 Data Contoh (Referensi Buku Excel Semester I)
                  </div>
                  <p className="text-xs sm:text-sm text-amber-900">
                    Data ini disediakan sebagai contoh referensi awal. Jika Bapak sudah paham cara penggunaannya dan ingin mulai memakai aplikasi secara resmi dari nol (tabel kosong), silakan klik tombol di samping:
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleClearForOfficialUse}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-700 px-5 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-rose-800 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  Kosongkan Data Contoh (Mulai Resmi)
                </button>
              </div>
            )}

            {/* Kotak Info Surat / Faktur Aktif */}
            <div className="rounded-xl border-2 border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <FileText className="h-5 w-5 text-blue-700" />
                    Data Surat Penerimaan (Faktur, BAST, & Surat Pesanan)
                  </h3>
                  {primaryReceipt ? (
                    <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-1 text-sm text-slate-700">
                      <div>
                        Rekanan/CV:{" "}
                        <strong className="text-slate-900">
                          {report.master.vendors.find(
                            (v) => v.id === primaryReceipt.vendorId
                          )?.name ?? "CV. Sativa Jaya"}
                        </strong>
                      </div>
                      <div>
                        No. Faktur:{" "}
                        <strong className="font-mono text-slate-900">
                          {primaryReceipt.invoiceNo}
                        </strong>{" "}
                        ({formatDateId(primaryReceipt.invoiceDate)})
                      </div>
                      <div>
                        No. BAST:{" "}
                        <strong className="font-mono text-slate-900">
                          {primaryReceipt.bastNo}
                        </strong>{" "}
                        ({formatDateId(primaryReceipt.bastDate)})
                      </div>
                      <div>
                        No. SP:{" "}
                        <strong className="font-mono text-slate-900">
                          {primaryReceipt.orderNo ?? "-"}
                        </strong>{" "}
                        ({formatDateId(primaryReceipt.orderDate)})
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-slate-600">
                      Belum ada dokumen surat penerimaan aktif. Klik tombol{" "}
                      <strong>&ldquo;Isi Nomor Surat / Faktur&rdquo;</strong> di
                      samping atau langsung tambah barang baru di bawah.
                    </p>
                  )}
                </div>

                {!editingReceiptId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingReceiptId(primaryReceipt?.id ?? "NEW");
                      setReceiptForm({
                        receiptId: primaryReceipt?.id ?? "NEW",
                        receiptDate: toInputDate(primaryReceipt?.receiptDate),
                        vendorId:
                          primaryReceipt?.vendorId ??
                          report.master.vendors[0]?.id ??
                          "",
                        invoiceNo:
                          primaryReceipt?.invoiceNo ??
                          `01/FAKTUR/BRIDA/${report.budgetYear}`,
                        invoiceDate: toInputDate(primaryReceipt?.invoiceDate),
                        bastNo:
                          primaryReceipt?.bastNo ??
                          `01/BA/STP/BRIDA/${report.budgetYear}`,
                        bastDate: toInputDate(primaryReceipt?.bastDate),
                        orderNo:
                          primaryReceipt?.orderNo ??
                          `01/PES/BRIDA/${report.budgetYear}`,
                        orderDate: toInputDate(primaryReceipt?.orderDate),
                        notes: primaryReceipt?.notes ?? "",
                      });
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 cursor-pointer shrink-0"
                  >
                    <Pencil className="h-4 w-4" />
                    {primaryReceipt
                      ? "Ubah Nomor Surat / Faktur"
                      : "Isi Nomor Surat / Faktur"}
                  </button>
                )}
              </div>

              {/* Form Edit Surat jika tombol Ubah diklik */}
              {editingReceiptId && (
                <div className="mt-4 border-t-2 border-slate-200 pt-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Nama Rekanan / CV:
                      </label>
                      <select
                        value={receiptForm.vendorId}
                        onChange={(e) =>
                          setReceiptForm({
                            ...receiptForm,
                            vendorId: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 font-semibold"
                      >
                        {report.master.vendors.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Tanggal Terima Barang:
                      </label>
                      <input
                        type="date"
                        value={receiptForm.receiptDate}
                        onChange={(e) =>
                          setReceiptForm({
                            ...receiptForm,
                            receiptDate: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Nomor Faktur:
                      </label>
                      <input
                        type="text"
                        value={receiptForm.invoiceNo}
                        onChange={(e) =>
                          setReceiptForm({
                            ...receiptForm,
                            invoiceNo: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Tanggal Faktur:
                      </label>
                      <input
                        type="date"
                        value={receiptForm.invoiceDate}
                        onChange={(e) =>
                          setReceiptForm({
                            ...receiptForm,
                            invoiceDate: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Nomor BAST:
                      </label>
                      <input
                        type="text"
                        value={receiptForm.bastNo}
                        onChange={(e) =>
                          setReceiptForm({
                            ...receiptForm,
                            bastNo: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Tanggal BAST:
                      </label>
                      <input
                        type="date"
                        value={receiptForm.bastDate}
                        onChange={(e) =>
                          setReceiptForm({
                            ...receiptForm,
                            bastDate: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Nomor Surat Pesanan (SP):
                      </label>
                      <input
                        type="text"
                        value={receiptForm.orderNo}
                        onChange={(e) =>
                          setReceiptForm({
                            ...receiptForm,
                            orderNo: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Tanggal SP:
                      </label>
                      <input
                        type="date"
                        value={receiptForm.orderDate}
                        onChange={(e) =>
                          setReceiptForm({
                            ...receiptForm,
                            orderDate: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingReceiptId(null)}
                      className="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="h-4 w-4" /> Batal
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleSaveReceiptHeader}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      <Save className="h-4 w-4" /> Simpan Perubahan Surat
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Header Tabel Utama + Tombol Tambah Barang */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  DAFTAR BARANG MASUK & PEMBAGIAN KE UNIT KERJA
                </h2>
                <p className="text-sm text-slate-600">
                  Klik tombol{" "}
                  <span className="inline-block rounded bg-blue-100 px-2 py-0.5 font-bold text-blue-800">
                    ✏️ Ubah
                  </span>{" "}
                  di sebelah kanan barang untuk mengganti nama, harga, jumlah
                  masuk, atau jumlah pembagian.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={startAddNewRow}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-800 transition-colors cursor-pointer"
                >
                  <Plus className="h-5 w-5" />
                  Tambah Barang Baru
                </button>
              </div>
            </div>

            {/* Kotak Tambah Barang Baru (Muncul saat tombol "+ Tambah Barang Baru" diklik) */}
            {isAddingNewRow && (
              <div className="rounded-2xl border-2 border-emerald-600 bg-emerald-50/70 p-5 space-y-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-emerald-200 pb-2">
                  <h3 className="text-base font-extrabold text-emerald-950 flex items-center gap-2">
                    <Plus className="h-5 w-5 text-emerald-700" />
                    Tambah Baris Barang Baru ke Buku Excel
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsAddingNewRow(false)}
                    className="text-sm font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    ✕ Tutup
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                  <div className="sm:col-span-2">
                    <label className="font-bold text-slate-800 block mb-1">
                      Nama Barang:
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Kabel NYM 2x1.5 mm"
                      value={rowForm.name}
                      onChange={(e) =>
                        setRowForm({ ...rowForm, name: e.target.value })
                      }
                      className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-base font-semibold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-800 block mb-1">
                      Merek / Ukuran:
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Supreme / Schneider"
                      value={rowForm.specification}
                      onChange={(e) =>
                        setRowForm({
                          ...rowForm,
                          specification: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-base"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-800 block mb-1">
                      Satuan Ukuran:
                    </label>
                    <select
                      value={rowForm.unit}
                      onChange={(e) =>
                        setRowForm({ ...rowForm, unit: e.target.value })
                      }
                      className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-base font-semibold"
                    >
                      {UNIT_OPTIONS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-800 block mb-1">
                      Harga Satuan (Rp):
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={rowForm.unitPrice}
                      onChange={(e) =>
                        setRowForm({
                          ...rowForm,
                          unitPrice: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-base font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-blue-900 block mb-1">
                      Jumlah Barang Masuk:
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rowForm.incomingQty}
                      onChange={(e) =>
                        setRowForm({
                          ...rowForm,
                          incomingQty: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-lg border-2 border-blue-400 bg-blue-50 px-3 py-2 text-base font-bold text-blue-950"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-amber-900 block mb-1">
                      Dibagi ke BRIDA:
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rowForm.qtyBrida}
                      onChange={(e) =>
                        setRowForm({
                          ...rowForm,
                          qtyBrida: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-lg border-2 border-amber-400 bg-white px-3 py-2 text-base font-bold"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="font-bold text-amber-900 block mb-1">
                        Ke SSTP:
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={rowForm.qtySstp}
                        onChange={(e) =>
                          setRowForm({
                            ...rowForm,
                            qtySstp: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border-2 border-amber-400 bg-white px-3 py-2 text-base font-bold"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-amber-900 block mb-1">
                        Ke KRS:
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={rowForm.qtyKrs}
                        onChange={(e) =>
                          setRowForm({
                            ...rowForm,
                            qtyKrs: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border-2 border-amber-400 bg-white px-3 py-2 text-base font-bold"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div className="text-sm font-bold text-slate-700">
                    Total Harga Masuk:{" "}
                    <span className="text-emerald-800 font-mono text-base">
                      {formatRupiah(rowForm.incomingQty * rowForm.unitPrice)}
                    </span>{" "}
                    • Sisa Stok:{" "}
                    <span className="font-extrabold">
                      {rowForm.incomingQty -
                        (rowForm.qtyBrida + rowForm.qtySstp + rowForm.qtyKrs)}{" "}
                      {rowForm.unit}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingNewRow(false)}
                      className="rounded-xl border-2 border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleSaveRow(undefined)}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      <Save className="h-4 w-4" />
                      Simpan Barang Baru
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TABEL EXCEL INTERAKTIF 18 BARANG */}
            <div className="overflow-x-auto rounded-2xl border-2 border-slate-800 shadow-xs">
              <table className="w-full min-w-[1180px] border-collapse text-sm xl:text-base">
                <thead>
                  <tr className="bg-emerald-800 text-white font-bold text-center">
                    <th
                      rowSpan={2}
                      className="border border-slate-600 px-3 py-3.5 w-14"
                    >
                      No
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-600 px-4 py-3.5 text-left min-w-[240px]"
                    >
                      Nama Barang
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-600 px-4 py-3.5 min-w-[140px]"
                    >
                      Merek / Ukuran
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-600 px-3 py-3.5 w-24"
                    >
                      Satuan
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-600 px-4 py-3.5 bg-blue-900 w-32"
                    >
                      Barang Masuk
                    </th>
                    <th
                      colSpan={3}
                      className="border border-slate-600 px-4 py-2 bg-amber-700"
                    >
                      Pembagian Barang Keluar per Unit Kerja
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-600 px-3 py-3.5 bg-emerald-950 w-28"
                    >
                      Sisa Stok
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-600 px-4 py-3.5 text-right min-w-[150px]"
                    >
                      Harga Satuan (Rp)
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-600 px-4 py-3.5 text-right min-w-[165px]"
                    >
                      Jumlah Harga (Rp)
                    </th>
                    <th
                      rowSpan={2}
                      className="no-print border border-slate-600 px-4 py-3.5 w-52"
                    >
                      Tombol Ubah / Hapus
                    </th>
                  </tr>
                  <tr className="bg-amber-600 text-white font-bold text-center text-xs xl:text-sm">
                    <th className="border border-slate-600 px-3 py-2 w-28">
                      BRIDA Sumsel
                    </th>
                    <th className="border border-slate-600 px-3 py-2 w-28">
                      UPTB SSTP
                    </th>
                    <th className="border border-slate-600 px-3 py-2 w-28">
                      UPTB KRS
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300">
                  {report.stockSummaries.length === 0 && (
                    <tr>
                      <td
                        colSpan={12}
                        className="border border-slate-300 px-6 py-12 text-center bg-emerald-50/40"
                      >
                        <div className="mx-auto max-w-xl space-y-3">
                          <div className="text-lg font-extrabold text-emerald-950">
                            ✅ Buku Kerja Bersih & Siap Digunakan Secara Resmi
                          </div>
                          <p className="text-sm text-slate-700">
                            Seluruh data contoh/referensi telah dikosongkan. Bapak
                            dapat mulai mencatat data barang resmi dengan klik tombol{" "}
                            <strong>&ldquo;+ Tambah Barang Baru&rdquo;</strong> di
                            bawah ini:
                          </p>
                          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                            <button
                              type="button"
                              onClick={startAddNewRow}
                              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-800 cursor-pointer"
                            >
                              <Plus className="h-5 w-5" />
                              Tambah Barang Resmi Pertama
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={handleLoadReferenceData}
                              className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-3 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                            >
                              <RotateCcw className="h-4 w-4" />
                              Tampilkan Kembali 18 Data Contoh (Referensi)
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                  {report.stockSummaries.map((item) => {
                    const isEditing = editingItemId === item.itemId;

                    if (isEditing) {
                      const editRemaining =
                        Number(rowForm.incomingQty) -
                        (Number(rowForm.qtyBrida) +
                          Number(rowForm.qtySstp) +
                          Number(rowForm.qtyKrs));
                      const editTotalRp =
                        Number(rowForm.incomingQty) * Number(rowForm.unitPrice);

                      return (
                        <tr
                          key={item.itemId}
                          className="bg-amber-50/90 border-2 border-blue-600"
                        >
                          <td className="border border-slate-400 px-2 py-2.5 text-center font-extrabold">
                            {item.sortOrder}
                          </td>
                          <td className="border border-slate-400 px-2 py-2">
                            <input
                              type="text"
                              value={rowForm.name}
                              onChange={(e) =>
                                setRowForm({ ...rowForm, name: e.target.value })
                              }
                              className="w-full rounded-lg border-2 border-blue-500 bg-white px-2.5 py-1.5 font-bold text-slate-900"
                            />
                          </td>
                          <td className="border border-slate-400 px-2 py-2">
                            <input
                              type="text"
                              value={rowForm.specification}
                              onChange={(e) =>
                                setRowForm({
                                  ...rowForm,
                                  specification: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border-2 border-blue-500 bg-white px-2.5 py-1.5 text-slate-900"
                            />
                          </td>
                          <td className="border border-slate-400 px-2 py-2">
                            <select
                              value={rowForm.unit}
                              onChange={(e) =>
                                setRowForm({ ...rowForm, unit: e.target.value })
                              }
                              className="w-full rounded-lg border-2 border-blue-500 bg-white px-2 py-1.5 font-semibold"
                            >
                              {UNIT_OPTIONS.map((u) => (
                                <option key={u} value={u}>
                                  {u}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="border border-slate-400 px-2 py-2 bg-blue-50">
                            <input
                              type="number"
                              min={0}
                              value={rowForm.incomingQty}
                              onChange={(e) =>
                                setRowForm({
                                  ...rowForm,
                                  incomingQty: Number(e.target.value),
                                })
                              }
                              className="w-20 rounded-lg border-2 border-blue-600 bg-white px-2 py-1.5 text-center font-extrabold text-blue-900"
                            />
                          </td>
                          <td className="border border-slate-400 px-2 py-2 bg-amber-100/50">
                            <input
                              type="number"
                              min={0}
                              value={rowForm.qtyBrida}
                              onChange={(e) =>
                                setRowForm({
                                  ...rowForm,
                                  qtyBrida: Number(e.target.value),
                                })
                              }
                              className="w-16 rounded-lg border-2 border-amber-500 bg-white px-2 py-1.5 text-center font-bold"
                            />
                          </td>
                          <td className="border border-slate-400 px-2 py-2 bg-amber-100/50">
                            <input
                              type="number"
                              min={0}
                              value={rowForm.qtySstp}
                              onChange={(e) =>
                                setRowForm({
                                  ...rowForm,
                                  qtySstp: Number(e.target.value),
                                })
                              }
                              className="w-16 rounded-lg border-2 border-amber-500 bg-white px-2 py-1.5 text-center font-bold"
                            />
                          </td>
                          <td className="border border-slate-400 px-2 py-2 bg-amber-100/50">
                            <input
                              type="number"
                              min={0}
                              value={rowForm.qtyKrs}
                              onChange={(e) =>
                                setRowForm({
                                  ...rowForm,
                                  qtyKrs: Number(e.target.value),
                                })
                              }
                              className="w-16 rounded-lg border-2 border-amber-500 bg-white px-2 py-1.5 text-center font-bold"
                            />
                          </td>
                          <td
                            className={`border border-slate-400 px-2 py-2 text-center font-extrabold ${
                              editRemaining < 0
                                ? "bg-rose-200 text-rose-800"
                                : "bg-emerald-50 text-emerald-900"
                            }`}
                          >
                            {editRemaining}
                          </td>
                          <td className="border border-slate-400 px-2 py-2">
                            <input
                              type="number"
                              min={0}
                              step={500}
                              value={rowForm.unitPrice}
                              onChange={(e) =>
                                setRowForm({
                                  ...rowForm,
                                  unitPrice: Number(e.target.value),
                                })
                              }
                              className="w-28 rounded-lg border-2 border-blue-500 bg-white px-2 py-1.5 text-right font-mono font-bold"
                            />
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-right font-mono font-extrabold text-slate-900">
                            {formatRupiah(editTotalRp, false)}
                          </td>
                          <td className="no-print border border-slate-400 px-2 py-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleSaveRow(item.itemId)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-800 cursor-pointer"
                              >
                                <Check className="h-4 w-4" />
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingItemId(null)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-400 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr
                        key={item.itemId}
                        className="hover:bg-emerald-50/40 transition-colors"
                      >
                        <td className="border border-slate-300 px-3 py-3.5 text-center font-bold text-slate-600">
                          {item.sortOrder}
                        </td>
                        <td className="border border-slate-300 px-4 py-3.5 font-bold text-slate-900">
                          {item.name}
                        </td>
                        <td className="border border-slate-300 px-4 py-3.5 text-center text-slate-700">
                          {item.specification}
                        </td>
                        <td className="border border-slate-300 px-3 py-3.5 text-center font-medium text-slate-700">
                          {item.unit}
                        </td>
                        <td className="border border-slate-300 px-4 py-3.5 text-center font-extrabold text-blue-800 bg-blue-50/40 text-base xl:text-lg">
                          {item.incomingQty}
                        </td>
                        <td className="border border-slate-300 px-3 py-3.5 text-center font-bold text-slate-900 bg-amber-50/30 text-base xl:text-lg">
                          {item.qtyBrida}
                        </td>
                        <td className="border border-slate-300 px-3 py-3.5 text-center font-bold text-slate-900 bg-amber-50/30 text-base xl:text-lg">
                          {item.qtySstp}
                        </td>
                        <td className="border border-slate-300 px-3 py-3.5 text-center font-bold text-slate-900 bg-amber-50/30 text-base xl:text-lg">
                          {item.qtyKrs}
                        </td>
                        <td className="border border-slate-300 px-3 py-3.5 text-center bg-emerald-50/40">
                          <span
                            className={`inline-block rounded-lg px-3 py-1 text-sm xl:text-base font-extrabold ${
                              item.remainingQty > 0
                                ? "bg-emerald-100 text-emerald-900"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {item.remainingQty}
                          </span>
                        </td>
                        <td className="border border-slate-300 px-4 py-3.5 text-right font-mono font-semibold text-slate-800">
                          {formatRupiah(item.unitPrice, false)}
                        </td>
                        <td className="border border-slate-300 px-4 py-3.5 text-right font-mono font-extrabold text-slate-900">
                          {formatRupiah(item.incomingValue, false)}
                        </td>
                        <td className="no-print border border-slate-300 px-3 py-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => startEditRow(item)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs xl:text-sm font-bold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                              Ubah
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-100 px-3 py-2 text-xs xl:text-sm font-bold text-rose-700 hover:bg-rose-200 transition-colors cursor-pointer"
                              title="Hapus Barang"
                            >
                              <Trash2 className="h-4 w-4" />
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-900 text-white font-extrabold text-sm">
                    <td
                      colSpan={4}
                      className="border border-slate-700 px-4 py-3 text-right uppercase"
                    >
                      Jumlah Total Keseluruhan
                    </td>
                    <td className="border border-slate-700 px-3 py-3 text-center text-base">
                      {formatNumber(report.metrics.totalIncomingQty)}
                    </td>
                    <td className="border border-slate-700 px-2.5 py-3 text-center text-base">
                      {formatNumber(
                        report.stockSummaries.reduce(
                          (s, i) => s + i.qtyBrida,
                          0
                        )
                      )}
                    </td>
                    <td className="border border-slate-700 px-2.5 py-3 text-center text-base">
                      {formatNumber(
                        report.stockSummaries.reduce((s, i) => s + i.qtySstp, 0)
                      )}
                    </td>
                    <td className="border border-slate-700 px-2.5 py-3 text-center text-base">
                      {formatNumber(
                        report.stockSummaries.reduce((s, i) => s + i.qtyKrs, 0)
                      )}
                    </td>
                    <td className="border border-slate-700 px-2.5 py-3 text-center text-base text-emerald-300">
                      {formatNumber(report.metrics.totalRemainingQty)}
                    </td>
                    <td className="border border-slate-700 px-3 py-3" />
                    <td className="border border-slate-700 px-3 py-3 text-right font-mono text-base text-amber-300">
                      {formatRupiah(report.metrics.totalIncomingValue)}
                    </td>
                    <td className="no-print border border-slate-700" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* ===================================================================
            SHEET 2: BUKU PENERIMAAN BARANG (Sheet: Terima) + CRUD
           =================================================================== */}
        {activeSheet === "terima" && (
          <div className="space-y-4">
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div>
                <h3 className="text-base font-extrabold text-blue-950">
                  Sheet 2: Buku Penerimaan Barang (Format Dinas)
                </h3>
                <p className="text-xs sm:text-sm text-blue-800">
                  Bapak dapat mengubah Kuantitas & Harga langsung di tabel ini,
                  atau menambah Faktur Penerimaan baru.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/transaksi/masuk"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" />+ Buat Faktur Penerimaan Baru
                </Link>
              </div>
            </div>

            {/* Kop Dinas */}
            <div className="text-sm font-bold text-slate-800 space-y-0.5 font-mono">
              <div>OPD : BRIDA Provinsi Sumatera Selatan</div>
              <div>KOTA : Palembang</div>
              <div>PROVINSI : Sumatera Selatan</div>
            </div>
            <div className="text-center border-b-2 border-slate-900 pb-3">
              <h2 className="text-lg font-extrabold uppercase">
                BUKU PENERIMAAN BARANG
              </h2>
              <p className="text-sm font-bold text-slate-700 uppercase">
                KOMPONEN ALAT LISTRIK DAN ELEKTRONIK SEMESTER I TAHUN{" "}
                {report.budgetYear}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-800 text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                    <th className="border border-slate-800 px-2 py-2">No</th>
                    <th className="border border-slate-800 px-2 py-2">
                      TANGGAL
                    </th>
                    <th className="border border-slate-800 px-2 py-2">DARI</th>
                    <th className="border border-slate-800 px-2 py-2">
                      NO. FAKTUR
                    </th>
                    <th className="border border-slate-800 px-2 py-2">
                      TGL FAKTUR
                    </th>
                    <th className="border border-slate-800 px-3 py-2 text-left">
                      NAMA BARANG
                    </th>
                    <th className="border border-slate-800 px-2 py-2">
                      KUANTITAS
                    </th>
                    <th className="border border-slate-800 px-2 py-2">
                      SATUAN
                    </th>
                    <th className="border border-slate-800 px-2 py-2 text-right">
                      HARGA SATUAN (Rp.)
                    </th>
                    <th className="border border-slate-800 px-2 py-2 text-right">
                      JUMLAH HARGA (Rp.)
                    </th>
                    <th className="border border-slate-800 px-2 py-2">
                      TGL BAST
                    </th>
                    <th className="border border-slate-800 px-2 py-2">
                      NOMOR BAST
                    </th>
                    <th className="no-print border border-slate-800 px-2 py-2 w-36">
                      AKSI UBAH / HAPUS
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.incomingRows.map((row) => {
                    const isEditInc = editingIncomingRowId === row.id;
                    return (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="border border-slate-800 px-2 py-2 text-center font-bold">
                          {row.no}
                        </td>
                        <td className="border border-slate-800 px-2 py-2 text-center whitespace-nowrap">
                          {row.isFirstInReceipt
                            ? formatDateId(row.receiptDate)
                            : ""}
                        </td>
                        <td className="border border-slate-800 px-2 py-2 font-semibold">
                          {row.isFirstInReceipt ? row.vendorName : ""}
                        </td>
                        <td className="border border-slate-800 px-2 py-2 font-mono">
                          {row.isFirstInReceipt ? row.invoiceNo : ""}
                        </td>
                        <td className="border border-slate-800 px-2 py-2 text-center whitespace-nowrap">
                          {row.isFirstInReceipt
                            ? formatDateId(row.invoiceDate)
                            : ""}
                        </td>
                        <td className="border border-slate-800 px-3 py-2 font-bold text-slate-900">
                          {row.itemName}
                        </td>
                        <td className="border border-slate-800 px-2 py-2 text-center font-bold">
                          {isEditInc ? (
                            <input
                              type="number"
                              min={1}
                              value={incRowForm.quantity}
                              onChange={(e) =>
                                setIncRowForm({
                                  ...incRowForm,
                                  quantity: Number(e.target.value),
                                })
                              }
                              className="w-20 rounded border-2 border-blue-500 px-2 py-1 text-center font-bold"
                            />
                          ) : (
                            row.quantity
                          )}
                        </td>
                        <td className="border border-slate-800 px-2 py-2 text-center">
                          {row.unit}
                        </td>
                        <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                          {isEditInc ? (
                            <input
                              type="number"
                              min={0}
                              step={500}
                              value={incRowForm.unitPrice}
                              onChange={(e) =>
                                setIncRowForm({
                                  ...incRowForm,
                                  unitPrice: Number(e.target.value),
                                })
                              }
                              className="w-28 rounded border-2 border-blue-500 px-2 py-1 text-right font-mono font-bold"
                            />
                          ) : (
                            formatRupiah(row.unitPrice, false)
                          )}
                        </td>
                        <td className="border border-slate-800 px-2 py-2 text-right font-mono font-bold">
                          {formatRupiah(
                            isEditInc
                              ? incRowForm.quantity * incRowForm.unitPrice
                              : row.totalPrice,
                            false
                          )}
                        </td>
                        <td className="border border-slate-800 px-2 py-2 text-center whitespace-nowrap">
                          {row.isFirstInReceipt
                            ? formatDateId(row.bastDate)
                            : ""}
                        </td>
                        <td className="border border-slate-800 px-2 py-2 font-mono">
                          {row.isFirstInReceipt ? row.bastNo : ""}
                        </td>
                        <td className="no-print border border-slate-800 px-2 py-2 text-center">
                          {isEditInc ? (
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleSaveIncomingItemRow(row.id)}
                                className="rounded bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white cursor-pointer"
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingIncomingRowId(null)}
                                className="rounded bg-slate-200 px-2 py-1 text-xs font-bold text-slate-700 cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingIncomingRowId(row.id);
                                  setIncRowForm({
                                    quantity: row.quantity,
                                    unitPrice: row.unitPrice,
                                  });
                                }}
                                className="rounded bg-blue-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
                              >
                                ✏️ Ubah
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteIncomingItemRow(
                                    row.id,
                                    row.itemName
                                  )
                                }
                                className="rounded bg-rose-100 px-2 py-1 text-xs font-bold text-rose-700 hover:bg-rose-200 cursor-pointer"
                              >
                                🗑️
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-slate-200 font-extrabold text-slate-900">
                    <td
                      colSpan={6}
                      className="border border-slate-800 px-3 py-2.5 text-center uppercase"
                    >
                      Jumlah Total Penerimaan
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-center">
                      {formatNumber(report.metrics.totalIncomingQty)}
                    </td>
                    <td colSpan={2} className="border border-slate-800" />
                    <td className="border border-slate-800 px-2 py-2.5 text-right font-mono">
                      {formatRupiah(report.metrics.totalIncomingValue, false)}
                    </td>
                    <td colSpan={3} className="border border-slate-800" />
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Daftar Faktur Penerimaan jika ada lebih dari 1 faktur */}
            {report.master.receipts.length > 1 && (
              <div className="no-print rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="text-sm font-bold text-slate-800">
                  Kelola Dokumen Faktur Penerimaan:
                </div>
                <div className="flex flex-wrap gap-2">
                  {report.master.receipts.map((r) => (
                    <div
                      key={r.id}
                      className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                    >
                      <span>
                        Faktur: {r.invoiceNo} ({formatDateId(r.receiptDate)})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            !window.confirm(
                              `Hapus seluruh dokumen Faktur ${r.invoiceNo}?`
                            )
                          )
                            return;
                          startTransition(async () => {
                            const res = await deleteIncomingReceiptAction(r.id);
                            if (res.success) {
                              toast.success(res.message);
                              router.refresh();
                            } else {
                              toast.error(res.message);
                            }
                          });
                        }}
                        className="text-rose-600 hover:underline font-bold cursor-pointer"
                      >
                        Hapus Faktur
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===================================================================
            SHEET 3: PEMBAGIAN BARANG TW 1 (Sheet: Pembagian Brg TW 1)
           =================================================================== */}
        {activeSheet === "pembagian" && (
          <div className="space-y-4">
            <div className="text-center border-b-2 border-slate-900 pb-3">
              <h2 className="text-lg font-extrabold uppercase">
                BUKU PENYALURAN / PEMBAGIAN BARANG PER UNIT KERJA
              </h2>
              <p className="text-sm font-bold text-slate-700 uppercase">
                KOMPONEN ALAT LISTRIK DAN ELEKTRONIK SEMESTER I TAHUN{" "}
                {report.budgetYear}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-800 text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      No
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-800 px-3 py-2 text-left"
                    >
                      NAMA BARANG
                    </th>
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      MASUK
                    </th>
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      SATUAN
                    </th>
                    <th
                      colSpan={3}
                      className="border border-slate-800 px-2 py-1.5 bg-amber-100"
                    >
                      PEMBAGIAN FISIK PER UNIT
                    </th>
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      TOTAL KELUAR
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-800 px-2 py-2 bg-emerald-100"
                    >
                      SISA STOK
                    </th>
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      HARGA SATUAN (Rp.)
                    </th>
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      JUMLAH HARGA (Rp.)
                    </th>
                    <th
                      colSpan={3}
                      className="border border-slate-800 px-2 py-1.5 bg-blue-100"
                    >
                      NILAI RUPIAH PER UNIT (Rp.)
                    </th>
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      SISA (Rp.)
                    </th>
                  </tr>
                  <tr className="bg-slate-100 text-slate-900 font-bold text-center text-xs">
                    <th className="border border-slate-800 px-2 py-1">BRIDA</th>
                    <th className="border border-slate-800 px-2 py-1">
                      UPTB SSTP
                    </th>
                    <th className="border border-slate-800 px-2 py-1">
                      UPTB KRS
                    </th>
                    <th className="border border-slate-800 px-2 py-1">BRIDA</th>
                    <th className="border border-slate-800 px-2 py-1">
                      UPTB SSTP
                    </th>
                    <th className="border border-slate-800 px-2 py-1">
                      UPTB KRS
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.stockSummaries.map((item) => (
                    <tr key={item.itemId} className="hover:bg-slate-50">
                      <td className="border border-slate-800 px-2 py-1.5 text-center">
                        {item.sortOrder}
                      </td>
                      <td className="border border-slate-800 px-3 py-1.5 font-bold text-slate-900">
                        {item.name}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-bold">
                        {item.incomingQty}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center">
                        {item.unit}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center bg-amber-50/40 font-semibold">
                        {item.qtyBrida}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center bg-amber-50/40 font-semibold">
                        {item.qtySstp}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center bg-amber-50/40 font-semibold">
                        {item.qtyKrs}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-bold">
                        {item.outgoingQty}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-extrabold bg-emerald-50/40">
                        {item.remainingQty}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono">
                        {formatRupiah(item.unitPrice, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono font-bold">
                        {formatRupiah(item.incomingValue, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono bg-blue-50/30">
                        {formatRupiah(item.valBrida, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono bg-blue-50/30">
                        {formatRupiah(item.valSstp, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono bg-blue-50/30">
                        {formatRupiah(item.valKrs, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono font-bold">
                        {formatRupiah(item.remainingValue, false)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-200 font-extrabold text-slate-900">
                    <td
                      colSpan={2}
                      className="border border-slate-800 px-3 py-2.5 text-center uppercase"
                    >
                      Jumlah Total
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-center">
                      {formatNumber(report.metrics.totalIncomingQty)}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5" />
                    <td className="border border-slate-800 px-2 py-2.5 text-center">
                      {formatNumber(
                        report.stockSummaries.reduce(
                          (s, i) => s + i.qtyBrida,
                          0
                        )
                      )}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-center">
                      {formatNumber(
                        report.stockSummaries.reduce((s, i) => s + i.qtySstp, 0)
                      )}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-center">
                      {formatNumber(
                        report.stockSummaries.reduce((s, i) => s + i.qtyKrs, 0)
                      )}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-center">
                      {formatNumber(report.metrics.totalOutgoingQty)}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-center">
                      {formatNumber(report.metrics.totalRemainingQty)}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5" />
                    <td className="border border-slate-800 px-2 py-2.5 text-right font-mono">
                      {formatRupiah(report.metrics.totalIncomingValue, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-right font-mono">
                      {formatRupiah(report.metrics.bridaValue, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-right font-mono">
                      {formatRupiah(report.metrics.sstpValue, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-right font-mono">
                      {formatRupiah(report.metrics.krsValue, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-right font-mono">
                      {formatRupiah(report.metrics.totalRemainingValue, false)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ===================================================================
            SHEET 4: BUKU PENGELUARAN BARANG (Sheet: Pengeluaran 1 & 3) + CRUD
           =================================================================== */}
        {activeSheet === "pengeluaran" && (
          <div className="space-y-5">
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4">
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-amber-950">
                  Sheet 4: Buku Pengeluaran Barang (SPPB per Unit Kerja)
                </h3>
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-amber-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hideZeroOutgoing}
                    onChange={(e) => setHideZeroOutgoing(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-400"
                  />
                  Sembunyikan baris barang yang jumlah keluarnya 0
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/transaksi/keluar"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-700"
                >
                  <Plus className="h-4 w-4" />+ Buat SPPB Pengeluaran Baru
                </Link>
              </div>
            </div>

            {/* Daftar SPPB untuk di-edit nomor suratnya */}
            <div className="no-print grid grid-cols-1 md:grid-cols-3 gap-3">
              {report.outgoingGroups.map((g, idx) => (
                <div
                  key={g.shipmentId}
                  className="rounded-xl border border-slate-300 bg-slate-50 p-3.5 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold uppercase text-blue-800">
                      SPPB Unit {idx + 1}: {g.workUnitName}
                    </div>
                    <div className="text-sm font-mono font-bold text-slate-900 mt-0.5">
                      {g.sppbNo}
                    </div>
                    <div className="text-xs text-slate-600">
                      Tgl Keluar: {formatDateId(g.shipmentDate)} • Tgl Serah:{" "}
                      {formatDateId(g.deliveryDate)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingShipmentId(g.shipmentId);
                        setShipmentForm({
                          shipmentId: g.shipmentId,
                          shipmentDate: toInputDate(g.shipmentDate),
                          sppbNo: g.sppbNo,
                          sppbDate: toInputDate(g.sppbDate),
                          workUnitId: g.workUnitId,
                          deliveryDate: toInputDate(g.deliveryDate),
                          recipientName: g.recipientName ?? "",
                          notes: g.notes ?? "",
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Ubah No. SPPB / Tanggal
                    </button>
                    {report.outgoingGroups.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            !window.confirm(
                              `Hapus dokumen SPPB ${g.sppbNo} (${g.workUnitName})?`
                            )
                          )
                            return;
                          startTransition(async () => {
                            const res = await deleteOutgoingShipmentAction(
                              g.shipmentId
                            );
                            if (res.success) {
                              toast.success(res.message);
                              router.refresh();
                            } else {
                              toast.error(res.message);
                            }
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-200 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Modal/Box Edit SPPB Header */}
            {editingShipmentId && (
              <div className="no-print rounded-xl border-2 border-blue-600 bg-blue-50/60 p-4 space-y-3">
                <div className="text-sm font-extrabold text-blue-950">
                  Ubah Dokumen SPPB Pengeluaran Barang
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Unit Kerja Penerima:
                    </label>
                    <select
                      value={shipmentForm.workUnitId}
                      onChange={(e) =>
                        setShipmentForm({
                          ...shipmentForm,
                          workUnitId: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 font-semibold"
                    >
                      {report.master.workUnits.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Nomor SPPB:
                    </label>
                    <input
                      type="text"
                      value={shipmentForm.sppbNo}
                      onChange={(e) =>
                        setShipmentForm({
                          ...shipmentForm,
                          sppbNo: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Tanggal Dikeluarkan:
                    </label>
                    <input
                      type="date"
                      value={shipmentForm.shipmentDate}
                      onChange={(e) =>
                        setShipmentForm({
                          ...shipmentForm,
                          shipmentDate: e.target.value,
                          sppbDate: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Tanggal Penyerahan:
                    </label>
                    <input
                      type="date"
                      value={shipmentForm.deliveryDate}
                      onChange={(e) =>
                        setShipmentForm({
                          ...shipmentForm,
                          deliveryDate: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingShipmentId(null)}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleSaveShipmentHeader}
                    className="rounded-lg bg-emerald-700 px-5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Simpan Perubahan SPPB
                  </button>
                </div>
              </div>
            )}

            <div className="text-center border-b-2 border-slate-900 pb-3">
              <h2 className="text-lg font-extrabold uppercase">
                BUKU PENGELUARAN BARANG
              </h2>
              <p className="text-sm font-bold text-slate-700 uppercase">
                KOMPONEN ALAT LISTRIK DAN ELEKTRONIK SEMESTER I TAHUN{" "}
                {report.budgetYear}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-800 text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                    <th className="border border-slate-800 px-2 py-2">NO</th>
                    <th className="border border-slate-800 px-2 py-2">
                      TANGGAL / NO. SPPB
                    </th>
                    <th className="border border-slate-800 px-2 py-2">
                      NO URUT
                    </th>
                    <th className="border border-slate-800 px-3 py-2 text-left">
                      NAMA BARANG
                    </th>
                    <th className="border border-slate-800 px-2 py-2">
                      KUANTITAS
                    </th>
                    <th className="border border-slate-800 px-2 py-2">
                      SATUAN
                    </th>
                    <th className="border border-slate-800 px-2 py-2 text-right">
                      HARGA SATUAN (Rp.)
                    </th>
                    <th className="border border-slate-800 px-2 py-2 text-right">
                      JUMLAH HARGA (Rp.)
                    </th>
                    <th className="border border-slate-800 px-3 py-2">
                      UNTUK BAGIAN (UNIT KERJA)
                    </th>
                    <th className="border border-slate-800 px-2 py-2">
                      TANGGAL PENYERAHAN
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.outgoingGroups.map((group, gIdx) => {
                    const rowsToRender = hideZeroOutgoing
                      ? group.rows.filter((r) => r.quantity > 0)
                      : group.rows;

                    return rowsToRender
                      .map((row, rIdx) => (
                        <tr
                          key={`${group.shipmentId}-${row.itemId}`}
                          className="hover:bg-slate-50"
                        >
                          <td className="border border-slate-800 px-2 py-1.5 text-center font-bold">
                            {rIdx === 0 ? gIdx + 1 : ""}
                          </td>
                          <td className="border border-slate-800 px-2 py-1.5 text-center font-mono text-xs">
                            {rIdx === 0
                              ? formatDateId(group.shipmentDate)
                              : rIdx === 3
                              ? group.sppbNo
                              : ""}
                          </td>
                          <td className="border border-slate-800 px-2 py-1.5 text-center">
                            {row.noUrut}
                          </td>
                          <td className="border border-slate-800 px-3 py-1.5 font-semibold text-slate-900">
                            {row.itemName}
                          </td>
                          <td className="border border-slate-800 px-2 py-1.5 text-center font-bold">
                            {row.quantity}
                          </td>
                          <td className="border border-slate-800 px-2 py-1.5 text-center">
                            {row.unit}
                          </td>
                          <td className="border border-slate-800 px-2 py-1.5 text-right font-mono">
                            {formatRupiah(row.unitPrice, false)}
                          </td>
                          <td className="border border-slate-800 px-2 py-1.5 text-right font-mono font-bold">
                            {formatRupiah(row.totalPrice, false)}
                          </td>
                          <td className="border border-slate-800 px-3 py-1.5 font-bold text-blue-900">
                            {rIdx === 0 ? group.workUnitFullName : ""}
                          </td>
                          <td className="border border-slate-800 px-2 py-1.5 text-center">
                            {rIdx === 0 ? formatDateId(group.deliveryDate) : ""}
                          </td>
                        </tr>
                      ))
                      .concat([
                        <tr
                          key={`${group.shipmentId}-sub`}
                          className="bg-amber-100/80 font-extrabold text-slate-900"
                        >
                          <td
                            colSpan={4}
                            className="border border-slate-800 px-3 py-2 text-center"
                          >
                            Jumlah ({group.workUnitFullName})
                          </td>
                          <td className="border border-slate-800 px-2 py-2 text-center">
                            {formatNumber(group.totalQuantity)}
                          </td>
                          <td colSpan={2} className="border border-slate-800" />
                          <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                            {formatRupiah(group.totalValue, false)}
                          </td>
                          <td colSpan={2} className="border border-slate-800" />
                        </tr>,
                      ]);
                  })}
                  <tr className="bg-slate-200 font-extrabold text-slate-900">
                    <td
                      colSpan={4}
                      className="border border-slate-800 px-3 py-2.5 text-center uppercase"
                    >
                      Jumlah Total Pengeluaran
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-center">
                      {formatNumber(report.metrics.totalOutgoingQty)}
                    </td>
                    <td colSpan={2} className="border border-slate-800" />
                    <td className="border border-slate-800 px-2 py-2.5 text-right font-mono">
                      {formatRupiah(report.metrics.totalOutgoingValue, false)}
                    </td>
                    <td colSpan={2} className="border border-slate-800" />
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ===================================================================
            SHEET 5: KARTU BARANG (Sheet: Kartu Brg)
           =================================================================== */}
        {activeSheet === "kartu-barang" && (
          <div className="space-y-4">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-100 p-4 border border-slate-300">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <Filter className="h-5 w-5 text-emerald-700" />
                Pilih Barang yang Ingin Dilihat:
              </div>
              <select
                value={selectedItemId}
                onChange={(e) => setSelectedItemId(e.target.value)}
                className="rounded-xl border-2 border-slate-400 bg-white px-4 py-2 text-sm font-bold text-slate-900"
              >
                <option value="ALL">
                  Tampilkan Semua Barang ({report.stockSummaries.length} Item)
                </option>
                {report.stockSummaries.map((item) => (
                  <option key={item.itemId} value={item.itemId}>
                    {item.sortOrder}. {item.name} — Sisa: {item.remainingQty}{" "}
                    {item.unit}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-center border-b-2 border-slate-900 pb-3">
              <h2 className="text-lg font-extrabold uppercase">KARTU BARANG</h2>
              <p className="text-sm font-bold text-slate-700 uppercase">
                KOMPONEN ALAT LISTRIK DAN ELEKTRONIK SEMESTER I TAHUN{" "}
                {report.budgetYear}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-800 text-sm">
                <thead>
                  <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                    <th className="border border-slate-800 px-3 py-2 w-16">
                      No Urut
                    </th>
                    <th className="border border-slate-800 px-3 py-2 w-32">
                      TANGGAL
                    </th>
                    <th className="border border-slate-800 px-3 py-2 text-left">
                      URAIAN (NAMA BARANG)
                    </th>
                    <th className="border border-slate-800 px-3 py-2 w-24">
                      MASUK
                    </th>
                    <th className="border border-slate-800 px-3 py-2 w-24">
                      KELUAR
                    </th>
                    <th className="border border-slate-800 px-3 py-2 w-24">
                      SISA
                    </th>
                    <th className="border border-slate-800 px-3 py-2 text-left">
                      KETERANGAN
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMutations.map((m, idx) => {
                    const prev = filteredMutations[idx - 1];
                    const isFirst = !prev || prev.itemId !== m.itemId;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="border border-slate-800 px-3 py-2 text-center font-bold">
                          {isFirst ? m.itemNo : ""}
                        </td>
                        <td className="border border-slate-800 px-3 py-2 text-center">
                          {formatDateId(m.date)}
                        </td>
                        <td className="border border-slate-800 px-3 py-2 font-bold text-slate-900">
                          {m.itemName}
                        </td>
                        <td className="border border-slate-800 px-3 py-2 text-center font-bold text-blue-700">
                          {m.type === "MASUK" ? m.inQty : "-"}
                        </td>
                        <td className="border border-slate-800 px-3 py-2 text-center font-bold text-amber-700">
                          {m.type === "KELUAR" ? m.outQty : "-"}
                        </td>
                        <td className="border border-slate-800 px-3 py-2 text-center font-extrabold">
                          {m.balanceQty}
                        </td>
                        <td className="border border-slate-800 px-3 py-2 text-slate-700">
                          {m.type === "MASUK"
                            ? `Diterima dari ${m.counterparty}`
                            : `Disalurkan ke ${m.counterparty}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ===================================================================
            SHEET 6: KARTU PERSEDIAAN BARANG (Sheet: Kartu Sedia Brg)
           =================================================================== */}
        {activeSheet === "kartu-persediaan" && (
          <div className="space-y-4">
            <div className="text-center border-b-2 border-slate-900 pb-3">
              <h2 className="text-lg font-extrabold uppercase">
                KARTU PERSEDIAAN BARANG
              </h2>
              <p className="text-sm font-bold text-slate-700 uppercase">
                KOMPONEN ALAT LISTRIK DAN ELEKTRONIK SEMESTER I TAHUN{" "}
                {report.budgetYear}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-800 text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      NO
                    </th>
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      TANGGAL
                    </th>
                    <th rowSpan={2} className="border border-slate-800 px-3 py-2">
                      SURAT DASAR PENERIMAAN / PENGELUARAN
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-800 px-3 py-2 text-left"
                    >
                      URAIAN (NAMA BARANG)
                    </th>
                    <th colSpan={3} className="border border-slate-800 px-2 py-1">
                      BARANG - BARANG (FISIK)
                    </th>
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      HARGA SATUAN (Rp.)
                    </th>
                    <th colSpan={3} className="border border-slate-800 px-2 py-1">
                      JUMLAH HARGA BARANG (RUPIAH)
                    </th>
                  </tr>
                  <tr className="bg-slate-100 text-slate-900 font-bold text-center">
                    <th className="border border-slate-800 px-2 py-1">MASUK</th>
                    <th className="border border-slate-800 px-2 py-1">KELUAR</th>
                    <th className="border border-slate-800 px-2 py-1">SISA</th>
                    <th className="border border-slate-800 px-2 py-1">
                      BERTAMBAH
                    </th>
                    <th className="border border-slate-800 px-2 py-1">
                      BERKURANG
                    </th>
                    <th className="border border-slate-800 px-2 py-1">SISA</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStockSummaries.map((item, idx) => (
                    <tr key={item.itemId} className="hover:bg-slate-50">
                      <td className="border border-slate-800 px-2 py-1.5 text-center">
                        {item.sortOrder}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center">
                        {idx === 0
                          ? formatDateId(primaryReceipt?.receiptDate)
                          : ""}
                      </td>
                      <td className="border border-slate-800 px-3 py-1.5 text-xs">
                        {idx === 0 &&
                          `Penerimaan : SP No : ${
                            primaryReceipt?.orderNo ?? "59/PES/BRIDA/2026"
                          }`}
                        {idx === 4 && "Surat Perintah Pengeluaran Barang :"}
                        {idx === 5 && "Lihat di buku pengeluaran barang"}
                      </td>
                      <td className="border border-slate-800 px-3 py-1.5 font-bold text-slate-900">
                        {item.name}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-bold">
                        {item.incomingQty}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-bold">
                        {item.outgoingQty}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-extrabold">
                        {item.remainingQty}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono">
                        {formatRupiah(item.unitPrice, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono">
                        {formatRupiah(item.incomingValue, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono">
                        {formatRupiah(item.outgoingValue, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono font-bold">
                        {formatRupiah(item.remainingValue, false)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-200 font-extrabold text-slate-900">
                    <td
                      colSpan={4}
                      className="border border-slate-800 px-3 py-2.5 text-center uppercase"
                    >
                      Jumlah Total
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-center">
                      {formatNumber(report.metrics.totalIncomingQty)}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-center">
                      {formatNumber(report.metrics.totalOutgoingQty)}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-center">
                      {formatNumber(report.metrics.totalRemainingQty)}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5" />
                    <td className="border border-slate-800 px-2 py-2.5 text-right font-mono">
                      {formatRupiah(report.metrics.totalIncomingValue, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-right font-mono">
                      {formatRupiah(report.metrics.totalOutgoingValue, false)}
                    </td>
                    <td className="border border-slate-800 px-2 py-2.5 text-right font-mono">
                      {formatRupiah(report.metrics.totalRemainingValue, false)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ===================================================================
            SHEET 7: BUKU BARANG PAKAI HABIS (Sheet: Bk Brg Pk Hbs)
           =================================================================== */}
        {activeSheet === "pakai-habis" && (
          <div className="space-y-4">
            <div className="text-center border-b-2 border-slate-900 pb-3">
              <h2 className="text-lg font-extrabold uppercase">
                BUKU BARANG PAKAI HABIS
              </h2>
              <p className="text-sm font-bold text-slate-700 uppercase">
                KOMPONEN ALAT LISTRIK DAN ELEKTRONIK SEMESTER I TAHUN{" "}
                {report.budgetYear}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-800 text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-200 text-slate-900 font-bold text-center">
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      NO
                    </th>
                    <th colSpan={7} className="border border-slate-800 px-2 py-1.5">
                      P E N E R I M A A N
                    </th>
                    <th colSpan={4} className="border border-slate-800 px-2 py-1.5">
                      P E N G E L U A R A N
                    </th>
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      KET
                    </th>
                  </tr>
                  <tr className="bg-slate-100 text-slate-900 font-bold text-center text-xs">
                    <th className="border border-slate-800 px-2 py-1.5">
                      Tgl Terima
                    </th>
                    <th className="border border-slate-800 px-3 py-1.5 text-left">
                      Nama Barang
                    </th>
                    <th className="border border-slate-800 px-2 py-1.5">
                      Merek / Ukuran
                    </th>
                    <th className="border border-slate-800 px-2 py-1.5">
                      Tahun
                    </th>
                    <th className="border border-slate-800 px-2 py-1.5">
                      Jumlah Masuk
                    </th>
                    <th className="border border-slate-800 px-2 py-1.5">
                      Harga Satuan
                    </th>
                    <th className="border border-slate-800 px-2 py-1.5">
                      No. SP & BAST
                    </th>
                    <th className="border border-slate-800 px-2 py-1.5">
                      Tgl Keluar
                    </th>
                    <th className="border border-slate-800 px-2 py-1.5">
                      Diserahkan Kepada
                    </th>
                    <th className="border border-slate-800 px-2 py-1.5">
                      Jumlah Keluar
                    </th>
                    <th className="border border-slate-800 px-2 py-1.5">
                      Tgl Penyerahan
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.consumableBookRows.map((row, idx) => (
                    <tr key={row.itemId} className="hover:bg-slate-50">
                      <td className="border border-slate-800 px-2 py-1.5 text-center">
                        {row.no}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center">
                        {idx === 0 ? formatDateId(row.receiptDate) : ""}
                      </td>
                      <td className="border border-slate-800 px-3 py-1.5 font-bold text-slate-900">
                        {row.itemName}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center">
                        {row.specification}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center">
                        {row.manufactureYear}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-bold">
                        {row.incomingQty}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono">
                        {formatRupiah(row.unitPrice, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-mono text-xs">
                        {idx === 0
                          ? `SP: ${row.orderNo}`
                          : idx === 1
                          ? `BAST: ${row.bastNo}`
                          : ""}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center">
                        {idx === 0 ? formatDateId(row.shipmentDate) : ""}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-xs">
                        {row.deliveredTo}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-bold">
                        {row.outgoingQty}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center">
                        {idx === 0 ? formatDateId(row.deliveryDate) : ""}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-xs">
                        {row.notes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ===================================================================
            SHEET 8: KELOLA DATA MASTER (CV REKANAN & UNIT KERJA PENERIMA)
           =================================================================== */}
        {activeSheet === "master" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* CRUD REKANAN / CV PENYEDIA */}
            <div className="rounded-xl border-2 border-slate-300 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Truck className="h-5 w-5 text-blue-700" />
                    Daftar Rekanan / CV Penyedia Barang
                  </h3>
                  <p className="text-xs text-slate-600">
                    Tambah, ubah, atau hapus nama CV penyedia barang.
                  </p>
                </div>
              </div>

              {/* Form Tambah / Edit Vendor */}
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 space-y-3">
                <div className="text-xs font-bold uppercase text-slate-700">
                  {editingVendorId
                    ? "✏️ Ubah Data Rekanan"
                    : "➕ Tambah Rekanan / CV Baru"}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <input
                    type="text"
                    placeholder="Nama CV / PT (contoh: CV. Sativa Jaya)"
                    value={vendorForm.name}
                    onChange={(e) =>
                      setVendorForm({ ...vendorForm, name: e.target.value })
                    }
                    className="rounded-lg border-2 border-slate-300 bg-white px-3 py-2 font-semibold"
                  />
                  <input
                    type="text"
                    placeholder="Alamat / Kota (contoh: Palembang)"
                    value={vendorForm.address}
                    onChange={(e) =>
                      setVendorForm({ ...vendorForm, address: e.target.value })
                    }
                    className="rounded-lg border-2 border-slate-300 bg-white px-3 py-2"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  {editingVendorId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVendorId(null);
                        setVendorForm({
                          id: "",
                          name: "",
                          address: "Palembang",
                          phone: "-",
                        });
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        const res = await saveVendorAction({
                          id: editingVendorId ?? undefined,
                          name: vendorForm.name,
                          address: vendorForm.address,
                          phone: vendorForm.phone,
                        });
                        if (res.success) {
                          toast.success(res.message);
                          setEditingVendorId(null);
                          setVendorForm({
                            id: "",
                            name: "",
                            address: "Palembang",
                            phone: "-",
                          });
                          router.refresh();
                        } else {
                          toast.error(res.message);
                        }
                      });
                    }}
                    className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer"
                  >
                    {editingVendorId ? "Simpan Perubahan CV" : "+ Simpan CV Baru"}
                  </button>
                </div>
              </div>

              {/* Tabel Vendor */}
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {report.master.vendors.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between p-3.5 bg-white hover:bg-slate-50"
                  >
                    <div>
                      <div className="font-bold text-slate-900 text-sm">
                        {v.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        Alamat: {v.address || "-"}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVendorId(v.id);
                          setVendorForm({
                            id: v.id,
                            name: v.name,
                            address: v.address ?? "Palembang",
                            phone: v.phone ?? "-",
                          });
                        }}
                        className="rounded-lg bg-blue-100 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-200 cursor-pointer"
                      >
                        ✏️ Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!window.confirm(`Hapus rekanan "${v.name}"?`))
                            return;
                          startTransition(async () => {
                            const res = await deleteVendorAction(v.id);
                            if (res.success) {
                              toast.success(res.message);
                              router.refresh();
                            } else {
                              toast.error(res.message);
                            }
                          });
                        }}
                        className="rounded-lg bg-rose-100 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-200 cursor-pointer"
                      >
                        🗑️ Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* CRUD UNIT KERJA PENERIMA */}
            <div className="rounded-xl border-2 border-slate-300 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-emerald-700" />
                    Daftar Unit Kerja / Bagian Penerima
                  </h3>
                  <p className="text-xs text-slate-600">
                    Kelola nama Unit Kerja / UPTB penerima barang.
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 space-y-3">
                <div className="text-xs font-bold uppercase text-slate-700">
                  {editingUnitId
                    ? "✏️ Ubah Unit Kerja"
                    : "➕ Tambah Unit Kerja Baru"}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-sm">
                  <input
                    type="text"
                    placeholder="Nama Singkat (mis. UPTB SSTP)"
                    value={unitForm.name}
                    onChange={(e) =>
                      setUnitForm({ ...unitForm, name: e.target.value })
                    }
                    className="rounded-lg border-2 border-slate-300 bg-white px-3 py-2 font-semibold"
                  />
                  <input
                    type="text"
                    placeholder="Nama Lengkap di Laporan"
                    value={unitForm.fullName}
                    onChange={(e) =>
                      setUnitForm({ ...unitForm, fullName: e.target.value })
                    }
                    className="rounded-lg border-2 border-slate-300 bg-white px-3 py-2"
                  />
                  <input
                    type="text"
                    placeholder="Kode (BRIDA/SSTP/KRS)"
                    value={unitForm.alias}
                    onChange={(e) =>
                      setUnitForm({ ...unitForm, alias: e.target.value })
                    }
                    className="rounded-lg border-2 border-slate-300 bg-white px-3 py-2 font-mono uppercase"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  {editingUnitId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingUnitId(null);
                        setUnitForm({
                          id: "",
                          name: "",
                          fullName: "",
                          alias: "",
                        });
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        const res = await saveWorkUnitAction({
                          id: editingUnitId ?? undefined,
                          name: unitForm.name,
                          fullName: unitForm.fullName,
                          alias: unitForm.alias,
                        });
                        if (res.success) {
                          toast.success(res.message);
                          setEditingUnitId(null);
                          setUnitForm({
                            id: "",
                            name: "",
                            fullName: "",
                            alias: "",
                          });
                          router.refresh();
                        } else {
                          toast.error(res.message);
                        }
                      });
                    }}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    {editingUnitId
                      ? "Simpan Perubahan Unit"
                      : "+ Simpan Unit Baru"}
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {report.master.workUnits.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between p-3.5 bg-white hover:bg-slate-50"
                  >
                    <div>
                      <div className="font-bold text-slate-900 text-sm">
                        {u.name}{" "}
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-mono text-emerald-800">
                          {u.alias}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">{u.fullName}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingUnitId(u.id);
                          setUnitForm({
                            id: u.id,
                            name: u.name,
                            fullName: u.fullName,
                            alias: u.alias,
                          });
                        }}
                        className="rounded-lg bg-blue-100 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-200 cursor-pointer"
                      >
                        ✏️ Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!window.confirm(`Hapus unit kerja "${u.name}"?`))
                            return;
                          startTransition(async () => {
                            const res = await deleteWorkUnitAction(u.id);
                            if (res.success) {
                              toast.success(res.message);
                              router.refresh();
                            } else {
                              toast.error(res.message);
                            }
                          });
                        }}
                        className="rounded-lg bg-rose-100 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-200 cursor-pointer"
                      >
                        🗑️ Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* PENGATURAN DATA APLIKASI: MODE PENGGUNAAN RESMI VS DATA CONTOH REFERENSI */}
            <div className="lg:col-span-2 rounded-2xl border-2 border-slate-300 bg-slate-50 p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  ⚙️ Pengaturan Data Aplikasi (Mode Penggunaan Resmi vs Data Referensi Contoh)
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  Gunakan tombol di bawah ini untuk mengosongkan data contoh saat
                  aplikasi siap digunakan secara resmi, atau memuat kembali data
                  contoh untuk latihan/referensi.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border-2 border-rose-200 bg-white p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="text-sm sm:text-base font-extrabold text-rose-900">
                      🧹 Kosongkan Semua Barang & Transaksi (Mulai Resmi)
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Menghapus seluruh daftar barang beserta riwayat penerimaan dan
                      pengeluaran (termasuk 18 barang contoh), sehingga buku kerja
                      menjadi bersih (0 barang) dan siap diisi data kedinasan yang
                      resmi. Daftar Unit Kerja (BRIDA, SSTP, KRS) tetap tersimpan.
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleClearForOfficialUse}
                      className="inline-flex items-center gap-2 rounded-xl bg-rose-700 px-5 py-3 text-sm font-extrabold text-white hover:bg-rose-800 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Kosongkan Data & Mulai Penggunaan Resmi
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border-2 border-blue-200 bg-white p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="text-sm sm:text-base font-extrabold text-blue-900">
                      🔄 Tampilkan Kembali 18 Data Contoh Referensi Excel
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Memuat kembali 18 barang contoh beserta Faktur CV. Sativa Jaya
                      dan SPPB senilai Rp 7.516.000 (sesuai file{" "}
                      <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">
                        1. BUKU TERIMA DAN KELUAR ALE SMT I.xls
                      </code>
                      ) sebagai bahan referensi atau simulasi.
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleLoadReferenceData}
                      className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-extrabold text-white hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Muat 18 Data Contoh Referensi
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Sticky Excel Download Banner */}
      <div className="no-print rounded-2xl border-2 border-emerald-700 bg-emerald-800 p-4 text-white flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
        <div>
          <div className="text-base font-extrabold">
            Sudah selesai mengubah data barang?
          </div>
          <div className="text-xs sm:text-sm text-emerald-100">
            Klik tombol di samping untuk mengunduh file Excel (.xlsx) yang sudah
            lengkap berisi 6 Sheet Laporan Kedinasan.
          </div>
        </div>
        <a
          href={`/api/export/excel?semester=${report.semester}&year=${report.budgetYear}`}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm sm:text-base font-extrabold text-slate-950 shadow-sm hover:bg-amber-300 transition-colors shrink-0"
        >
          <Download className="h-5 w-5" />
          Download File Excel 6 Sheet (.xlsx)
        </a>
      </div>
    </div>
  );
}

