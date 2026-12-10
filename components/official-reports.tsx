"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  FileText,
  Filter,
  Info,
  PackagePlus,
  Pencil,
  Printer,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  FullInventoryReport,
  IncomingRowReport,
} from "@/lib/services/inventory";
import {
  DEFAULT_UNIT_OPTIONS,
  mergeUnitOptions,
  UnitSelect,
} from "@/components/ui/unit-select";
import {
  deleteIncomingItemRowAction,
  deleteIncomingReceiptAction,
  deleteOutgoingShipmentAction,
  updateIncomingItemRowAction,
  updateReceiptHeaderAction,
  updateShipmentHeaderAction,
} from "@/lib/actions/crud";
import { formatDateId, formatNumber, formatRupiah } from "@/lib/utils";

const REPORT_BOOKS = [
  { id: "terima", title: "1. Buku Penerimaan", desc: "Format Terima + BAST" },
  {
    id: "pembagian",
    title: "2. Pembagian Unit (TW 1)",
    desc: "Rekap Fisik & Nilai Rupiah",
  },
  {
    id: "pengeluaran",
    title: "3. Buku Pengeluaran",
    desc: "SPPB per Unit Kerja",
  },
  { id: "kartu-barang", title: "4. Kartu Barang", desc: "Mutasi Stok Fisik" },
  {
    id: "kartu-persediaan",
    title: "5. Kartu Persediaan",
    desc: "Nilai Rupiah & Saldo",
  },
  {
    id: "pakai-habis",
    title: "6. Buku Pakai Habis",
    desc: "Gabungan Masuk & Keluar",
  },
] as const;

export type ReportBookId = (typeof REPORT_BOOKS)[number]["id"];

function toInputDate(dateVal: Date | string | null | undefined): string {
  if (!dateVal) return "2026-03-12";
  const d = typeof dateVal === "string" ? new Date(dateVal) : dateVal;
  if (Number.isNaN(d.getTime())) return "2026-03-12";
  return d.toISOString().slice(0, 10);
}

export function OfficialReports({
  report,
  initialBook = "terima",
}: {
  report: FullInventoryReport;
  initialBook?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const validBook = REPORT_BOOKS.some((b) => b.id === initialBook)
    ? (initialBook as ReportBookId)
    : "terima";

  const [activeBook, setActiveBook] = useState<ReportBookId>(validBook);
  const [prevInitialBook, setPrevInitialBook] =
    useState<ReportBookId>(validBook);
  if (validBook !== prevInitialBook) {
    setPrevInitialBook(validBook);
    setActiveBook(validBook);
  }

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ bookId?: string }>;
      const nextId = custom.detail?.bookId;
      if (nextId && REPORT_BOOKS.some((b) => b.id === nextId)) {
        setActiveBook(nextId as ReportBookId);
      }
    };
    window.addEventListener("si-bmd-select-book", handler);
    return () => window.removeEventListener("si-bmd-select-book", handler);
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("si-bmd-sync-state", {
        detail: { bookId: activeBook, semester: report.semester },
      })
    );
  }, [activeBook, report.semester]);

  // Inline Receipt Header CRUD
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

  // Inline Receipt Row CRUD (Full Modal)
  const [customUnits, setCustomUnits] = useState<string[]>([]);
  const availableUnits = mergeUnitOptions(
    DEFAULT_UNIT_OPTIONS,
    report.stockSummaries.map((s) => s.unit),
    customUnits
  );
  const handleAddCustomUnit = (unit: string) => {
    setCustomUnits((prev) => mergeUnitOptions(prev, [unit]));
  };

  const [editingIncomingRow, setEditingIncomingRow] =
    useState<IncomingRowReport | null>(null);
  const [incRowForm, setIncRowForm] = useState({
    itemName: "",
    specification: "-",
    unit: "Buah",
    quantity: 1,
    unitPrice: 0,
    vendorId: report.master.vendors[0]?.id ?? "",
    receiptDate: "2026-03-12",
    invoiceNo: "",
    invoiceDate: "2026-03-12",
    bastNo: "",
    bastDate: "2026-03-12",
    orderNo: "",
    orderDate: "",
    notes: "",
  });

  useEffect(() => {
    if (!editingIncomingRow) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) {
        setEditingIncomingRow(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [editingIncomingRow, isPending]);

  const openEditIncomingModal = (row: IncomingRowReport) => {
    const matchedReceipt = report.master.receipts.find(
      (r) => r.id === row.receiptId
    );
    setIncRowForm({
      itemName: row.itemName,
      specification: row.specification || "-",
      unit: row.unit || "Buah",
      quantity: row.quantity,
      unitPrice: row.unitPrice,
      vendorId:
        matchedReceipt?.vendorId ?? report.master.vendors[0]?.id ?? "",
      receiptDate: toInputDate(row.receiptDate),
      invoiceNo: row.invoiceNo,
      invoiceDate: toInputDate(row.invoiceDate),
      bastNo: row.bastNo,
      bastDate: toInputDate(row.bastDate),
      orderNo: row.orderNo ?? "",
      orderDate: row.orderDate ? toInputDate(row.orderDate) : "",
      notes: row.notes ?? "",
    });
    setEditingIncomingRow(row);
  };

  // Inline Shipment (SPPB) Header CRUD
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

  // Filters
  const [selectedItemId, setSelectedItemId] = useState<string>("ALL");
  const [hideZeroOutgoing, setHideZeroOutgoing] = useState<boolean>(false);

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

  const handleSaveIncomingItemRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIncomingRow) return;
    if (!incRowForm.itemName.trim()) {
      toast.error("Nama barang tidak boleh kosong.");
      return;
    }
    if (!incRowForm.invoiceNo.trim()) {
      toast.error("Nomor faktur wajib diisi.");
      return;
    }
    if (incRowForm.quantity < 1) {
      toast.error("Kuantitas masuk minimal 1.");
      return;
    }

    startTransition(async () => {
      const res = await updateIncomingItemRowAction({
        incomingItemId: editingIncomingRow.id,
        itemName: incRowForm.itemName,
        specification: incRowForm.specification,
        unit: incRowForm.unit,
        quantity: incRowForm.quantity,
        unitPrice: incRowForm.unitPrice,
        vendorId: incRowForm.vendorId,
        receiptDate: incRowForm.receiptDate,
        invoiceNo: incRowForm.invoiceNo,
        invoiceDate: incRowForm.invoiceDate,
        bastNo: incRowForm.bastNo,
        bastDate: incRowForm.bastDate,
        orderNo: incRowForm.orderNo,
        orderDate: incRowForm.orderDate,
        notes: incRowForm.notes,
      });
      if (res.success) {
        toast.success(res.message);
        setEditingIncomingRow(null);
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

  const periodSuffix = `semester=${report.semester}&year=${report.budgetYear}`;
  const semesterRoman = report.semester === 2 ? "II" : "I";

  return (
    <div className="space-y-5">
      {/* Header & Book Switcher */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#047857]">
              6 Buku Laporan Kedinasan • Semester {semesterRoman} TA{" "}
              {report.budgetYear}
            </div>
            <h1 className="text-xl font-extrabold text-slate-900 mt-0.5">
              Dokumen Penatausahaan Persediaan (Format Resmi BRIDA)
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="h-4 w-4 text-slate-600" />
              Cetak / PDF
            </button>
            <a
              href={`/api/export/excel?${periodSuffix}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#047857] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-emerald-800 transition-colors"
            >
              <Download className="h-4 w-4" />
              Unduh Excel 6 Sheet (.xlsx)
            </a>
          </div>
        </div>

        {/* Clean 6 Book Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          {REPORT_BOOKS.map((book) => {
            const isActive = activeBook === book.id;
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => {
                  setActiveBook(book.id);
                  window.history.replaceState(
                    null,
                    "",
                    `/laporan?book=${book.id}&${periodSuffix}`
                  );
                }}
                className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[#0B2545] text-white shadow-2xs"
                    : "bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                {book.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Report Document Canvas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-2xs">
        {/* ===================================================================
            BOOK 1: BUKU PENERIMAAN BARANG (Sheet: Terima)
           =================================================================== */}
        {activeBook === "terima" && (
          <div className="space-y-5">
            {/* Inline Receipt Header Management */}
            <div className="no-print rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#047857]" />
                    Data Dokumen Penerimaan (Faktur, BAST, & Surat Pesanan)
                  </div>
                  {primaryReceipt ? (
                    <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-xs sm:text-sm text-slate-600">
                      <span>
                        CV:{" "}
                        <strong className="text-slate-900">
                          {report.master.vendors.find(
                            (v) => v.id === primaryReceipt.vendorId
                          )?.name ?? "CV. Sativa Jaya"}
                        </strong>
                      </span>
                      <span>
                        Faktur:{" "}
                        <strong className="font-mono text-slate-900">
                          {primaryReceipt.invoiceNo}
                        </strong>{" "}
                        ({formatDateId(primaryReceipt.invoiceDate)})
                      </span>
                      <span>
                        BAST:{" "}
                        <strong className="font-mono text-slate-900">
                          {primaryReceipt.bastNo}
                        </strong>
                      </span>
                      <span>
                        SP:{" "}
                        <strong className="font-mono text-slate-900">
                          {primaryReceipt.orderNo ?? "-"}
                        </strong>
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 mt-1">
                      Belum ada dokumen penerimaan aktif.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {primaryReceipt
                        ? "Ubah Nomor Surat"
                        : "Isi Nomor Surat"}
                    </button>
                  )}
                  <Link
                    href={`/input?${periodSuffix}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#047857] px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    <PackagePlus className="h-3.5 w-3.5" />+ Input Barang
                  </Link>
                </div>
              </div>

              {editingReceiptId && (
                <div className="border-t border-slate-200 pt-3 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs sm:text-sm">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Rekanan / CV
                      </label>
                      <select
                        value={receiptForm.vendorId}
                        onChange={(e) =>
                          setReceiptForm({
                            ...receiptForm,
                            vendorId: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold"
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
                        Tanggal Terima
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
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Nomor Faktur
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
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Tanggal Faktur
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
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Nomor BAST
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
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Tanggal BAST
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
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Nomor SP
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
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Tanggal SP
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
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingReceiptId(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" /> Batal
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleSaveReceiptHeader}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#047857] px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" /> Simpan Surat
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Official Kop Dinas */}
            <div className="text-xs sm:text-sm font-bold text-slate-800 space-y-0.5 font-mono">
              <div>OPD : BRIDA Provinsi Sumatera Selatan</div>
              <div>KOTA : Palembang</div>
              <div>PROVINSI : Sumatera Selatan</div>
            </div>
            <div className="text-center border-b-2 border-slate-900 pb-3">
              <h2 className="text-lg font-extrabold uppercase">
                BUKU PENERIMAAN BARANG
              </h2>
              <p className="text-sm font-bold text-slate-700 uppercase">
                {report.category.name.toUpperCase()} SEMESTER {semesterRoman}{" "}
                TAHUN {report.budgetYear}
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
                    <th className="no-print border border-slate-800 px-2 py-2 w-32">
                      AKSI
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.incomingRows.map((row) => (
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
                        {row.quantity}
                      </td>
                      <td className="border border-slate-800 px-2 py-2 text-center">
                        {row.unit}
                      </td>
                      <td className="border border-slate-800 px-2 py-2 text-right font-mono">
                        {formatRupiah(row.unitPrice, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-2 text-right font-mono font-bold">
                        {formatRupiah(row.totalPrice, false)}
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
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditIncomingModal(row)}
                            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-[#047857] hover:text-white cursor-pointer"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteIncomingItemRow(row.id, row.itemName)
                            }
                            className="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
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

            {/* Multiple Receipts Management */}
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
            BOOK 2: PEMBAGIAN BARANG TW 1 (Sheet: Pembagian Brg TW 1)
           =================================================================== */}
        {activeBook === "pembagian" && (
          <div className="space-y-4">
            <div className="text-center border-b-2 border-slate-900 pb-3">
              <h2 className="text-lg font-extrabold uppercase">
                BUKU PENYALURAN / PEMBAGIAN BARANG PER UNIT KERJA
              </h2>
              <p className="text-sm font-bold text-slate-700 uppercase">
                {report.category.name.toUpperCase()} SEMESTER {semesterRoman}{" "}
                TAHUN {report.budgetYear}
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
                      className="border border-slate-800 px-2 py-1.5 bg-slate-200"
                    >
                      PEMBAGIAN FISIK PER UNIT
                    </th>
                    <th rowSpan={2} className="border border-slate-800 px-2 py-2">
                      TOTAL KELUAR
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-800 px-2 py-2 bg-slate-200"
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
                      className="border border-slate-800 px-2 py-1.5 bg-slate-200"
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
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-semibold">
                        {item.qtyBrida}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-semibold">
                        {item.qtySstp}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-semibold">
                        {item.qtyKrs}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-bold">
                        {item.outgoingQty}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-center font-extrabold text-emerald-800">
                        {item.remainingQty}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono">
                        {formatRupiah(item.unitPrice, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono font-bold">
                        {formatRupiah(item.incomingValue, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono">
                        {formatRupiah(item.valBrida, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono">
                        {formatRupiah(item.valSstp, false)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1.5 text-right font-mono">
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
            BOOK 3: BUKU PENGELUARAN BARANG (Sheet: Pengeluaran 1 & 3)
           =================================================================== */}
        {activeBook === "pengeluaran" && (
          <div className="space-y-5">
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Buku Pengeluaran Barang (SPPB per Unit Kerja)
                </h3>
                <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hideZeroOutgoing}
                    onChange={(e) => setHideZeroOutgoing(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#047857]"
                  />
                  Sembunyikan baris barang yang jumlah keluarnya 0
                </label>
              </div>
              <Link
                href={`/input?${periodSuffix}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#047857] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-emerald-800 self-start"
              >
                <PackagePlus className="h-4 w-4" />+ Input Penyaluran Baru
              </Link>
            </div>

            {/* SPPB Cards */}
            <div className="no-print grid grid-cols-1 md:grid-cols-3 gap-3">
              {report.outgoingGroups.map((g, idx) => (
                <div
                  key={g.shipmentId}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold uppercase text-[#047857]">
                      SPPB Unit {idx + 1}: {g.workUnitName}
                    </div>
                    <div className="text-sm font-mono font-bold text-slate-900 mt-0.5">
                      {g.sppbNo}
                    </div>
                    <div className="text-xs text-slate-500">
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
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-[#047857] hover:text-white cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Ubah SPPB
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
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {editingShipmentId && (
              <div className="no-print rounded-xl border border-[#047857] bg-slate-50 p-4 space-y-3">
                <div className="text-sm font-bold text-slate-900">
                  Ubah Dokumen SPPB Pengeluaran Barang
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Unit Kerja Penerima
                    </label>
                    <select
                      value={shipmentForm.workUnitId}
                      onChange={(e) =>
                        setShipmentForm({
                          ...shipmentForm,
                          workUnitId: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold"
                    >
                      {report.master.workUnits.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Nomor SPPB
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
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Tanggal Penyaluran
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
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Tanggal Penyerahan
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
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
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
                    className="rounded-lg bg-[#047857] px-5 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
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
                {report.category.name.toUpperCase()} SEMESTER {semesterRoman}{" "}
                TAHUN {report.budgetYear}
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
                          <td className="border border-slate-800 px-3 py-1.5 font-semibold text-slate-900">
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
                          className="bg-slate-100 font-extrabold text-slate-900"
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
            BOOK 4: KARTU BARANG (Sheet: Kartu Brg)
           =================================================================== */}
        {activeBook === "kartu-barang" && (
          <div className="space-y-4">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <Filter className="h-4 w-4 text-[#047857]" />
                Pilih Barang yang Ingin Dilihat:
              </div>
              <select
                value={selectedItemId}
                onChange={(e) => setSelectedItemId(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-900"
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
                {report.category.name.toUpperCase()} SEMESTER {semesterRoman}{" "}
                TAHUN {report.budgetYear}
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
                        <td className="border border-slate-800 px-3 py-2 text-center font-bold text-slate-900">
                          {m.type === "MASUK" ? m.inQty : "-"}
                        </td>
                        <td className="border border-slate-800 px-3 py-2 text-center font-bold text-slate-700">
                          {m.type === "KELUAR" ? m.outQty : "-"}
                        </td>
                        <td className="border border-slate-800 px-3 py-2 text-center font-extrabold text-[#047857]">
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
            BOOK 5: KARTU PERSEDIAAN BARANG (Sheet: Kartu Sedia Brg)
           =================================================================== */}
        {activeBook === "kartu-persediaan" && (
          <div className="space-y-4">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <Filter className="h-4 w-4 text-[#047857]" />
                Filter Barang:
              </div>
              <select
                value={selectedItemId}
                onChange={(e) => setSelectedItemId(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-900"
              >
                <option value="ALL">
                  Tampilkan Semua Barang ({report.stockSummaries.length} Item)
                </option>
                {report.stockSummaries.map((item) => (
                  <option key={item.itemId} value={item.itemId}>
                    {item.sortOrder}. {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-center border-b-2 border-slate-900 pb-3">
              <h2 className="text-lg font-extrabold uppercase">
                KARTU PERSEDIAAN BARANG
              </h2>
              <p className="text-sm font-bold text-slate-700 uppercase">
                {report.category.name.toUpperCase()} SEMESTER {semesterRoman}{" "}
                TAHUN {report.budgetYear}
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
            BOOK 6: BUKU BARANG PAKAI HABIS (Sheet: Bk Brg Pk Hbs)
           =================================================================== */}
        {activeBook === "pakai-habis" && (
          <div className="space-y-4">
            <div className="text-center border-b-2 border-slate-900 pb-3">
              <h2 className="text-lg font-extrabold uppercase">
                BUKU BARANG PAKAI HABIS
              </h2>
              <p className="text-sm font-bold text-slate-700 uppercase">
                {report.category.name.toUpperCase()} SEMESTER {semesterRoman}{" "}
                TAHUN {report.budgetYear}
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
      </div>

      {/* MODAL EDIT FULL-ROW BUKU PENERIMAAN BARANG */}
      {editingIncomingRow && (() => {
        const itemSummary = report.stockSummaries.find(
          (s) => s.itemId === editingIncomingRow.itemId
        );
        const distributedQty = itemSummary?.outgoingQty ?? 0;

        return (
          <div className="no-print fixed inset-0 z-50 bg-[#0B2545]/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="max-w-3xl w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-xl border border-slate-200">
              {/* Modal Header */}
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-[#0B2545] text-white px-5 py-4 border-b-2 border-amber-500">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    Buku Penerimaan Barang
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold">
                    Ubah Data Penerimaan Barang (Baris #{editingIncomingRow.no})
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setEditingIncomingRow(null)}
                  className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10 hover:text-white cursor-pointer disabled:opacity-50"
                  title="Tutup"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Modal Body */}
              <form
                onSubmit={handleSaveIncomingItemRow}
                className="p-5 sm:p-6 space-y-6"
              >
                {/* BAGIAN 1: DATA BARANG & KUANTITAS */}
                <div className="space-y-4">
                  <div className="border-b border-slate-200 pb-2">
                    <h4 className="text-sm font-extrabold text-slate-900">
                      1. Data Barang, Satuan, & Nilai Penerimaan
                    </h4>
                    <p className="text-xs text-slate-500">
                      Perubahan nama, merek, atau satuan otomatis tersinkron ke
                      seluruh 6 buku laporan kedinasan.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-700 mb-1">
                        Nama Barang *
                      </label>
                      <input
                        type="text"
                        required
                        value={incRowForm.itemName}
                        onChange={(e) =>
                          setIncRowForm({
                            ...incRowForm,
                            itemName: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Merek / Ukuran
                      </label>
                      <input
                        type="text"
                        value={incRowForm.specification}
                        onChange={(e) =>
                          setIncRowForm({
                            ...incRowForm,
                            specification: e.target.value,
                          })
                        }
                        placeholder="Contoh: Schneider / Fort"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#047857] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Satuan
                      </label>
                      <UnitSelect
                        value={incRowForm.unit}
                        onChange={(nextUnit) =>
                          setIncRowForm({ ...incRowForm, unit: nextUnit })
                        }
                        options={availableUnits}
                        onAddCustomUnit={handleAddCustomUnit}
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Kuantitas Masuk *
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={incRowForm.quantity}
                        onChange={(e) =>
                          setIncRowForm({
                            ...incRowForm,
                            quantity: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-[#047857] focus:outline-none"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        Sudah disalurkan ke Unit Kerja:{" "}
                        <span className="font-bold text-slate-700">
                          {formatNumber(distributedQty)} {incRowForm.unit}
                        </span>
                      </p>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Harga Satuan (Rp)
                      </label>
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
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 focus:border-[#047857] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#047857]">
                        Jumlah Harga (Otomatis)
                      </span>
                      <span className="text-base font-extrabold font-mono text-slate-900">
                        {formatRupiah(
                          Math.max(0, Number(incRowForm.quantity) || 0) *
                            Math.max(0, Number(incRowForm.unitPrice) || 0)
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {/* BAGIAN 2: DATA DOKUMEN SURAT / FAKTUR & BAST */}
                <div className="space-y-4">
                  <div className="border-b border-slate-200 pb-2">
                    <h4 className="text-sm font-extrabold text-slate-900">
                      2. Data Dokumen Surat / Faktur & BAST
                    </h4>
                    <p className="text-xs text-slate-500">
                      Ubah tanggal penerimaan, rekanan penyedia, nomor faktur,
                      BAST, dan Surat Pesanan (SP).
                    </p>
                  </div>

                  {editingIncomingRow.receiptRowSpan > 1 && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-900">
                      <Info className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                      <span>
                        Faktur ini memuat{" "}
                        <strong>{editingIncomingRow.receiptRowSpan}</strong>{" "}
                        jenis barang. Perubahan tanggal, penyedia (CV), nomor
                        faktur, atau BAST akan berlaku untuk seluruh{" "}
                        {editingIncomingRow.receiptRowSpan} barang dalam faktur
                        ini.
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs sm:text-sm">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Dari / Rekanan (CV)
                      </label>
                      <select
                        value={incRowForm.vendorId}
                        onChange={(e) =>
                          setIncRowForm({
                            ...incRowForm,
                            vendorId: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                      >
                        {report.master.vendors.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Tanggal Terima
                      </label>
                      <input
                        type="date"
                        required
                        value={incRowForm.receiptDate}
                        onChange={(e) =>
                          setIncRowForm({
                            ...incRowForm,
                            receiptDate: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-[#047857] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Nomor Faktur *
                      </label>
                      <input
                        type="text"
                        required
                        value={incRowForm.invoiceNo}
                        onChange={(e) =>
                          setIncRowForm({
                            ...incRowForm,
                            invoiceNo: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 focus:border-[#047857] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Tanggal Faktur
                      </label>
                      <input
                        type="date"
                        value={incRowForm.invoiceDate}
                        onChange={(e) =>
                          setIncRowForm({
                            ...incRowForm,
                            invoiceDate: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-[#047857] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Nomor BAST
                      </label>
                      <input
                        type="text"
                        value={incRowForm.bastNo}
                        onChange={(e) =>
                          setIncRowForm({
                            ...incRowForm,
                            bastNo: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 focus:border-[#047857] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Tanggal BAST
                      </label>
                      <input
                        type="date"
                        value={incRowForm.bastDate}
                        onChange={(e) =>
                          setIncRowForm({
                            ...incRowForm,
                            bastDate: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-[#047857] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Nomor Surat Pesanan (SP)
                      </label>
                      <input
                        type="text"
                        value={incRowForm.orderNo}
                        onChange={(e) =>
                          setIncRowForm({
                            ...incRowForm,
                            orderNo: e.target.value,
                          })
                        }
                        placeholder="Opsional"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 focus:border-[#047857] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Tanggal SP
                      </label>
                      <input
                        type="date"
                        value={incRowForm.orderDate}
                        onChange={(e) =>
                          setIncRowForm({
                            ...incRowForm,
                            orderDate: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-[#047857] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Catatan
                      </label>
                      <input
                        type="text"
                        value={incRowForm.notes}
                        onChange={(e) =>
                          setIncRowForm({
                            ...incRowForm,
                            notes: e.target.value,
                          })
                        }
                        placeholder="Opsional"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-[#047857] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setEditingIncomingRow(null)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                  >
                    <X className="h-4 w-4" /> Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#047857] px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {isPending ? "Menyimpan..." : "Simpan Perubahan"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
