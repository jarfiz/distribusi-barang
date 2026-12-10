"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Layers,
  Minus,
  PackagePlus,
  PencilLine,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { FullInventoryReport } from "@/lib/services/inventory";
import { saveQuickSpreadsheetRowAction } from "@/lib/actions/crud";
import {
  saveUnifiedProcurementAction,
  type UnifiedEntryRowInput,
} from "@/lib/actions/unified";
import {
  DEFAULT_UNIT_OPTIONS,
  mergeUnitOptions,
  UnitSelect,
} from "@/components/ui/unit-select";
import { formatDateId, formatNumber, formatRupiah } from "@/lib/utils";

type UnitKey = "qtyBrida" | "qtySstp" | "qtyKrs";

interface AllocationState {
  qtyBrida: number;
  qtySstp: number;
  qtyKrs: number;
}

const UNIT_FIELDS: {
  key: UnitKey;
  label: string;
  shortLabel: string;
  dotClass: string;
  barClass: string;
}[] = [
  {
    key: "qtyBrida",
    label: "BRIDA Provinsi Sumsel",
    shortLabel: "BRIDA",
    dotClass: "bg-[#0B2545]",
    barClass: "bg-[#0B2545]",
  },
  {
    key: "qtySstp",
    label: "UPTB SSTP Sumsel",
    shortLabel: "SSTP",
    dotClass: "bg-[#047857]",
    barClass: "bg-[#047857]",
  },
  {
    key: "qtyKrs",
    label: "UPTB KRS Sumsel",
    shortLabel: "KRS",
    dotClass: "bg-amber-500",
    barClass: "bg-amber-500",
  },
];

function sanitizeNonNegInt(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.round(val));
}

/**
 * Rebalances unit allocations when one unit changes:
 * - If total available stock was already 100% allocated and user adjusts SSTP/KRS,
 *   BRIDA automatically increases/decreases to compensate (auto-balance).
 * - If total exceeds availablePool, excess is deducted from other units cleanly.
 */
function rebalanceAllocation(
  prev: AllocationState,
  changedField: UnitKey,
  rawNextValue: number,
  availablePool: number
): AllocationState {
  const pool = sanitizeNonNegInt(availablePool);
  const nextVal = Math.min(pool, sanitizeNonNegInt(rawNextValue));

  const current: AllocationState = {
    qtyBrida: sanitizeNonNegInt(prev.qtyBrida),
    qtySstp: sanitizeNonNegInt(prev.qtySstp),
    qtyKrs: sanitizeNonNegInt(prev.qtyKrs),
  };

  const prevSum = current.qtyBrida + current.qtySstp + current.qtyKrs;
  const wasFullyAllocated = pool > 0 && prevSum === pool;
  const delta = nextVal - current[changedField];

  const result: AllocationState = {
    ...current,
    [changedField]: nextVal,
  };

  if (wasFullyAllocated && changedField !== "qtyBrida") {
    const otherField: UnitKey =
      changedField === "qtySstp" ? "qtyKrs" : "qtySstp";
    if (delta < 0) {
      result.qtyBrida = Math.min(pool, result.qtyBrida + Math.abs(delta));
    } else if (delta > 0) {
      const takeFromBrida = Math.min(result.qtyBrida, delta);
      result.qtyBrida -= takeFromBrida;
      const leftover = delta - takeFromBrida;
      if (leftover > 0) {
        result[otherField] = Math.max(0, result[otherField] - leftover);
      }
    }
    return result;
  }

  let overflow = result.qtyBrida + result.qtySstp + result.qtyKrs - pool;
  if (overflow > 0) {
    const deductOrder: UnitKey[] =
      changedField === "qtyBrida"
        ? ["qtyKrs", "qtySstp"]
        : changedField === "qtySstp"
          ? ["qtyBrida", "qtyKrs"]
          : ["qtyBrida", "qtySstp"];

    for (const key of deductOrder) {
      if (overflow <= 0) break;
      const take = Math.min(result[key], overflow);
      result[key] -= take;
      overflow -= take;
    }
  }

  return result;
}

/**
 * Clamps existing allocations down smoothly when incoming/available pool decreases.
 */
function clampAllocationToPool(
  prev: AllocationState,
  newPool: number
): AllocationState {
  const pool = sanitizeNonNegInt(newPool);
  const result: AllocationState = {
    qtyBrida: sanitizeNonNegInt(prev.qtyBrida),
    qtySstp: sanitizeNonNegInt(prev.qtySstp),
    qtyKrs: sanitizeNonNegInt(prev.qtyKrs),
  };

  let overflow = result.qtyBrida + result.qtySstp + result.qtyKrs - pool;
  for (const key of ["qtyBrida", "qtyKrs", "qtySstp"] as UnitKey[]) {
    if (overflow <= 0) break;
    const take = Math.min(result[key], overflow);
    result[key] -= take;
    overflow -= take;
  }
  return result;
}

function splitEvenly(pool: number): AllocationState {
  const safePool = sanitizeNonNegInt(pool);
  const base = Math.floor(safePool / 3);
  const rem = safePool % 3;
  return {
    qtyBrida: base + rem,
    qtySstp: base,
    qtyKrs: base,
  };
}

function UnitAllocationPanel({
  title,
  availablePool,
  unitLabel,
  allocation,
  onChangeUnit,
  onSetAllBrida,
  onSplitEvenly,
  onResetWarehouse,
}: {
  title: string;
  availablePool: number;
  unitLabel: string;
  allocation: AllocationState;
  onChangeUnit: (field: UnitKey, nextValue: number) => void;
  onSetAllBrida: () => void;
  onSplitEvenly: () => void;
  onResetWarehouse: () => void;
}) {
  const qBrida = sanitizeNonNegInt(allocation.qtyBrida);
  const qSstp = sanitizeNonNegInt(allocation.qtySstp);
  const qKrs = sanitizeNonNegInt(allocation.qtyKrs);
  const outSum = qBrida + qSstp + qKrs;
  const remaining = availablePool - outSum;
  const isOver = remaining < 0;
  const isFullyAllocated = availablePool > 0 && remaining === 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
      {/* Header + Quick Presets */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="text-xs sm:text-sm font-extrabold text-slate-800 flex flex-wrap items-center gap-2">
          <Layers className="h-4 w-4 text-[#047857]" />
          <span>{title}</span>
          <span className="font-normal text-slate-500">
            (Tersedia untuk dibagi: {formatNumber(availablePool)} {unitLabel})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={availablePool <= 0}
            onClick={onSetAllBrida}
            className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Semua ke BRIDA
          </button>
          <button
            type="button"
            disabled={availablePool <= 0}
            onClick={onSplitEvenly}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Bagi Rata
          </button>
          <button
            type="button"
            onClick={onResetWarehouse}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Simpan di Gudang
          </button>
        </div>
      </div>

      {/* Visual Allocation Progress Bar */}
      {availablePool > 0 && (
        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden flex">
            {qBrida > 0 && (
              <div
                style={{
                  width: `${Math.min(100, (qBrida / availablePool) * 100)}%`,
                }}
                className="bg-[#0B2545] transition-all duration-200"
                title={`BRIDA: ${qBrida} ${unitLabel}`}
              />
            )}
            {qSstp > 0 && (
              <div
                style={{
                  width: `${Math.min(100, (qSstp / availablePool) * 100)}%`,
                }}
                className="bg-[#047857] transition-all duration-200"
                title={`SSTP: ${qSstp} ${unitLabel}`}
              />
            )}
            {qKrs > 0 && (
              <div
                style={{
                  width: `${Math.min(100, (qKrs / availablePool) * 100)}%`,
                }}
                className="bg-amber-500 transition-all duration-200"
                title={`KRS: ${qKrs} ${unitLabel}`}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
            <div className="flex flex-wrap items-center gap-3">
              {UNIT_FIELDS.map((u) => (
                <span key={u.key} className="inline-flex items-center gap-1">
                  <span className={`h-2 w-2 rounded-full ${u.dotClass}`} />
                  {u.shortLabel}: {formatNumber(allocation[u.key])}
                </span>
              ))}
            </div>
            {isFullyAllocated && (
              <span className="text-[#047857] font-bold">
                Auto-imbang aktif: ubah SSTP/KRS otomatis menyesuaikan BRIDA
              </span>
            )}
          </div>
        </div>
      )}

      {/* 3 Unit Inputs with Stepper & +Sisa */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {UNIT_FIELDS.map((unitField) => {
          const currentVal = sanitizeNonNegInt(allocation[unitField.key]);
          const maxForUnit = availablePool;

          return (
            <div
              key={unitField.key}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 min-w-0">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${unitField.dotClass}`}
                  />
                  <span className="truncate">{unitField.label}</span>
                </label>
                {remaining > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeUnit(unitField.key, currentVal + remaining)
                    }
                    className="shrink-0 rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-200 cursor-pointer transition-colors"
                    title={`Tambahkan sisa ${remaining} ${unitLabel} ke ${unitField.shortLabel}`}
                  >
                    +{formatNumber(remaining)} sisa
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentVal <= 0}
                  onClick={() => onChangeUnit(unitField.key, currentVal - 1)}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title={`Kurangi ${unitField.shortLabel}`}
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="number"
                  min={0}
                  max={maxForUnit > 0 ? maxForUnit : undefined}
                  value={currentVal}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) =>
                    onChangeUnit(unitField.key, Number(e.target.value))
                  }
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-center text-base font-extrabold text-slate-900 focus:border-[#047857] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={availablePool <= 0 || currentVal >= maxForUnit}
                  onClick={() => onChangeUnit(unitField.key, currentVal + 1)}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-emerald-50 hover:border-[#047857] hover:text-[#047857] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title={`Tambah ${unitField.shortLabel}`}
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Status Notice */}
      {isOver && (
        <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-rose-700">
          <ShieldAlert className="h-4 w-4" />
          Pembagian ({outSum}) melebihi stok tersedia ({availablePool}{" "}
          {unitLabel})!
        </div>
      )}
    </div>
  );
}

function createEmptyRow(defaultYear: number): UnifiedEntryRowInput {
  void defaultYear;
  return {
    itemMode: "new",
    itemId: "",
    name: "",
    specification: "",
    unit: "Buah",
    unitPrice: 0,
    incomingQty: 1,
    qtyBrida: 0,
    qtySstp: 0,
    qtyKrs: 0,
  };
}

export function UnifiedEntryForm({
  report,
  editItemId,
}: {
  report: FullInventoryReport;
  editItemId?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const existingItems = report.stockSummaries;
  const [customUnits, setCustomUnits] = useState<string[]>([]);
  const availableUnits = mergeUnitOptions(
    DEFAULT_UNIT_OPTIONS,
    existingItems.map((i) => i.unit),
    customUnits
  );
  const handleAddCustomUnit = (unit: string) => {
    setCustomUnits((prev) => mergeUnitOptions(prev, [unit]));
  };
  const initialEditTarget =
    (editItemId && existingItems.find((i) => i.itemId === editItemId)) ||
    existingItems[0];

  const [activeMode, setActiveMode] = useState<"create" | "edit">(
    editItemId && existingItems.length > 0 ? "edit" : "create"
  );

  // =========================================================================
  // MODE 1 STATE: CATAT BARANG MASUK & PEMBAGIAN BARU (SATU FORM TERPADU)
  // =========================================================================
  const hasReceipts = report.master.receipts.length > 0;
  const primaryReceipt = report.master.receipts[0];
  const todayStr = new Date().toISOString().slice(0, 10);

  const [receiptMode, setReceiptMode] = useState<"existing" | "new">(
    hasReceipts ? "existing" : "new"
  );
  const [selectedReceiptId, setSelectedReceiptId] = useState<string>(
    primaryReceipt?.id ?? ""
  );
  const [receiptDate, setReceiptDate] = useState<string>(todayStr);
  const [vendorMode, setVendorMode] = useState<"existing" | "new">(
    report.master.vendors.length > 0 ? "existing" : "new"
  );
  const [vendorId, setVendorId] = useState<string>(
    report.master.vendors[0]?.id ?? ""
  );
  const [newVendorName, setNewVendorName] = useState<string>("");
  const [newVendorAddress, setNewVendorAddress] = useState<string>("Palembang");
  const [invoiceNo, setInvoiceNo] = useState<string>("");
  const [bastNo, setBastNo] = useState<string>("");
  const [invoiceDate, setInvoiceDate] = useState<string>("");
  const [bastDate, setBastDate] = useState<string>("");
  const [orderNo, setOrderNo] = useState<string>("");
  const [orderDate, setOrderDate] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [showExtraDocDetails, setShowExtraDocDetails] = useState(false);

  const [rows, setRows] = useState<UnifiedEntryRowInput[]>([
    createEmptyRow(report.budgetYear),
  ]);

  // =========================================================================
  // MODE 2 STATE: UBAH / BAGIKAN BARANG YANG SUDAH ADA
  // =========================================================================
  const [selectedEditItemId, setSelectedEditItemId] = useState<string>(
    initialEditTarget?.itemId ?? ""
  );
  const [editForm, setEditForm] = useState({
    name: initialEditTarget?.name ?? "",
    specification: initialEditTarget?.specification ?? "-",
    manufactureYear: initialEditTarget?.manufactureYear ?? report.budgetYear,
    unit: initialEditTarget?.unit ?? "Buah",
    unitPrice: initialEditTarget?.unitPrice ?? 0,
    incomingQty: initialEditTarget?.incomingQty ?? 0,
    qtyBrida: initialEditTarget?.qtyBrida ?? 0,
    qtySstp: initialEditTarget?.qtySstp ?? 0,
    qtyKrs: initialEditTarget?.qtyKrs ?? 0,
  });

  const handleSelectEditItem = (nextItemId: string) => {
    setSelectedEditItemId(nextItemId);
    const found = existingItems.find((i) => i.itemId === nextItemId);
    if (found) {
      setEditForm({
        name: found.name,
        specification: found.specification,
        manufactureYear: found.manufactureYear,
        unit: found.unit,
        unitPrice: found.unitPrice,
        incomingQty: found.incomingQty,
        qtyBrida: found.qtyBrida,
        qtySstp: found.qtySstp,
        qtyKrs: found.qtyKrs,
      });
    }
  };

  // Helpers for Create Mode rows with auto-balancing allocation
  const updateRow = (
    idx: number,
    patch: Partial<UnifiedEntryRowInput>
  ) => {
    setRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const handleRowIncomingChange = (
    idx: number,
    nextIncoming: number,
    existingRemaining: number
  ) => {
    const safeIn = sanitizeNonNegInt(nextIncoming);
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const nextPool =
          row.itemMode === "existing" ? existingRemaining + safeIn : safeIn;
        const clamped = clampAllocationToPool(
          {
            qtyBrida: row.qtyBrida,
            qtySstp: row.qtySstp,
            qtyKrs: row.qtyKrs,
          },
          nextPool
        );
        return {
          ...row,
          incomingQty: safeIn,
          ...clamped,
        };
      })
    );
  };

  const handleRowUnitChange = (
    idx: number,
    field: UnitKey,
    nextValue: number,
    availablePool: number
  ) => {
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const balanced = rebalanceAllocation(
          {
            qtyBrida: row.qtyBrida,
            qtySstp: row.qtySstp,
            qtyKrs: row.qtyKrs,
          },
          field,
          nextValue,
          availablePool
        );
        return {
          ...row,
          ...balanced,
        };
      })
    );
  };

  const handleEditIncomingChange = (nextIncoming: number) => {
    const safeIn = sanitizeNonNegInt(nextIncoming);
    setEditForm((prev) => {
      const clamped = clampAllocationToPool(
        {
          qtyBrida: prev.qtyBrida,
          qtySstp: prev.qtySstp,
          qtyKrs: prev.qtyKrs,
        },
        safeIn
      );
      return {
        ...prev,
        incomingQty: safeIn,
        ...clamped,
      };
    });
  };

  const handleEditUnitChange = (field: UnitKey, nextValue: number) => {
    setEditForm((prev) => {
      const pool = sanitizeNonNegInt(Number(prev.incomingQty) || 0);
      const balanced = rebalanceAllocation(
        {
          qtyBrida: prev.qtyBrida,
          qtySstp: prev.qtySstp,
          qtyKrs: prev.qtyKrs,
        },
        field,
        nextValue,
        pool
      );
      return {
        ...prev,
        ...balanced,
      };
    });
  };

  const toggleRowItemMode = (idx: number, mode: "new" | "existing") => {
    if (mode === "existing" && existingItems.length > 0) {
      const first = existingItems[0];
      updateRow(idx, {
        itemMode: "existing",
        itemId: first.itemId,
        name: first.name,
        specification: first.specification,
        unit: first.unit,
        unitPrice: first.unitPrice,
        incomingQty: 1,
        qtyBrida: 0,
        qtySstp: 0,
        qtyKrs: 0,
      });
    } else {
      updateRow(idx, {
        itemMode: "new",
        itemId: "",
        name: "",
        specification: "",
        unit: "Buah",
        unitPrice: 0,
        incomingQty: 1,
        qtyBrida: 0,
        qtySstp: 0,
        qtyKrs: 0,
      });
    }
  };

  const handleExistingRowItemChange = (idx: number, nextItemId: string) => {
    const found = existingItems.find((i) => i.itemId === nextItemId);
    updateRow(idx, {
      itemId: nextItemId,
      name: found?.name ?? "",
      specification: found?.specification ?? "-",
      unit: found?.unit ?? "Buah",
      unitPrice: found?.unitPrice ?? 0,
    });
  };

  // Compute live validation & summary for Create Mode purely (React Compiler safe)
  const rowComputed = rows.map((row) => {
    const existingRef =
      row.itemMode === "existing" && row.itemId
        ? existingItems.find((i) => i.itemId === row.itemId)
        : undefined;
    const inQty = Math.max(0, Number(row.incomingQty) || 0);
    const price = Math.max(0, Number(row.unitPrice) || 0);
    const qBrida = Math.max(0, Number(row.qtyBrida) || 0);
    const qSstp = Math.max(0, Number(row.qtySstp) || 0);
    const qKrs = Math.max(0, Number(row.qtyKrs) || 0);
    const outSum = qBrida + qSstp + qKrs;
    const availablePool =
      row.itemMode === "existing"
        ? (existingRef?.remainingQty ?? 0) + inQty
        : inQty;
    const remaining = availablePool - outSum;
    const isOver = remaining < 0;

    return {
      existingRef,
      inQty,
      price,
      qBrida,
      qSstp,
      qKrs,
      outSum,
      availablePool,
      remaining,
      isOver,
      unitLabel:
        row.itemMode === "existing"
          ? existingRef?.unit ?? "Buah"
          : row.unit || "Buah",
      subtotal: inQty * price,
    };
  });

  const hasCreateViolation = rowComputed.some((c) => c.isOver);
  const totalCreateIncomingValue = rowComputed.reduce(
    (acc, c) => acc + c.subtotal,
    0
  );
  const totalCreateBrida = rowComputed.reduce((acc, c) => acc + c.qBrida, 0);
  const totalCreateSstp = rowComputed.reduce((acc, c) => acc + c.qSstp, 0);
  const totalCreateKrs = rowComputed.reduce((acc, c) => acc + c.qKrs, 0);
  const totalCreateRemaining = rowComputed.reduce(
    (acc, c) => acc + Math.max(0, c.remaining),
    0
  );

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (hasCreateViolation) {
      toast.error(
        "Periksa kembali jumlah pembagian unit — ada barang yang melebihi stok tersedia."
      );
      return;
    }

    startTransition(async () => {
      const res = await saveUnifiedProcurementAction({
        receiptMode,
        receiptId: receiptMode === "existing" ? selectedReceiptId : undefined,
        receiptDate,
        vendorMode,
        vendorId,
        newVendorName,
        newVendorAddress,
        invoiceNo,
        invoiceDate,
        bastNo,
        bastDate,
        orderNo,
        orderDate,
        semester: report.semester,
        budgetYear: report.budgetYear,
        notes,
        rows,
      });

      if (res.success) {
        toast.success(res.message);
        setRows([createEmptyRow(report.budgetYear)]);
        setInvoiceNo("");
        setBastNo("");
        setNotes("");
        router.push(`/?semester=${report.semester}&year=${report.budgetYear}`);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  // Edit mode validation
  const editOutTotal =
    (Number(editForm.qtyBrida) || 0) +
    (Number(editForm.qtySstp) || 0) +
    (Number(editForm.qtyKrs) || 0);
  const editRemaining = (Number(editForm.incomingQty) || 0) - editOutTotal;
  const editIsOver = editRemaining < 0;

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEditItemId) {
      toast.error("Pilih barang terlebih dahulu.");
      return;
    }
    if (editIsOver) {
      toast.error(
        `Total pembagian (${editOutTotal}) melebihi Jumlah Masuk (${editForm.incomingQty})!`
      );
      return;
    }

    startTransition(async () => {
      const res = await saveQuickSpreadsheetRowAction({
        itemId: selectedEditItemId,
        name: editForm.name,
        specification: editForm.specification,
        manufactureYear: editForm.manufactureYear,
        unit: editForm.unit,
        unitPrice: editForm.unitPrice,
        incomingQty: editForm.incomingQty,
        qtyBrida: editForm.qtyBrida,
        qtySstp: editForm.qtySstp,
        qtyKrs: editForm.qtyKrs,
        semester: report.semester,
        budgetYear: report.budgetYear,
      });

      if (res.success) {
        toast.success(res.message);
        router.push(`/?semester=${report.semester}&year=${report.budgetYear}`);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  };

  const selectedVendorName = (vId: string) =>
    report.master.vendors.find((v) => v.id === vId)?.name ?? "Rekanan";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-xs font-bold text-emerald-800">
            Satu Pintu Pengisian Terpadu • Semester{" "}
            {report.semester === 1 ? "I" : "II"} TA {report.budgetYear}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Input Data Persediaan & Penyaluran Barang
          </h1>
          <p className="text-sm text-slate-600">
            Cukup isi satu formulir ini — seluruh 6 buku laporan kedinasan dan
            file Excel otomatis diperbarui.
          </p>
        </div>

        <Link
          href={`/?semester=${report.semester}&year=${report.budgetYear}`}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </Link>
      </div>

      {/* Mode Switcher Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setActiveMode("create")}
          className={`flex items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm sm:text-base font-bold transition-all cursor-pointer ${
            activeMode === "create"
              ? "bg-[#0B2545] text-white shadow-xs"
              : "bg-slate-50 text-slate-700 hover:bg-slate-100"
          }`}
        >
          <PackagePlus className="h-5 w-5" />
          Catat Barang Masuk & Pembagian Baru
        </button>

        <button
          type="button"
          disabled={existingItems.length === 0}
          onClick={() => {
            setActiveMode("edit");
            if (!selectedEditItemId && existingItems[0]) {
              handleSelectEditItem(existingItems[0].itemId);
            }
          }}
          className={`flex items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm sm:text-base font-bold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            activeMode === "edit"
              ? "bg-[#0B2545] text-white shadow-xs"
              : "bg-slate-50 text-slate-700 hover:bg-slate-100"
          }`}
        >
          <PencilLine className="h-5 w-5" />
          Ubah / Bagikan Barang yang Sudah Ada ({existingItems.length})
        </button>
      </div>

      {/* =====================================================================
          MODE 1: FORM TERPADU (FAKTUR + BARANG + PEMBAGIAN SEKALIGUS)
         ===================================================================== */}
      {activeMode === "create" && (
        <form onSubmit={handleSubmitCreate} className="space-y-6">
          {/* LANGKAH 1: DATA SURAT / FAKTUR & PENYEDIA */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B2545] text-white text-sm font-extrabold">
                  1
                </span>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Langkah 1 — Data Surat / Faktur & Penyedia
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Pilih surat aktif yang sudah ada atau buat faktur pengadaan
                    baru.
                  </p>
                </div>
              </div>
            </div>

            {hasReceipts && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setReceiptMode("existing")}
                  className={`rounded-xl border-2 p-4 text-left transition-all cursor-pointer ${
                    receiptMode === "existing"
                      ? "border-[#047857] bg-emerald-50/60"
                      : "border-slate-200 bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-slate-900">
                      Tambahkan ke Surat Aktif
                    </span>
                    {receiptMode === "existing" && (
                      <CheckCircle2 className="h-5 w-5 text-[#047857]" />
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 font-mono">
                    {primaryReceipt?.invoiceNo} —{" "}
                    {selectedVendorName(primaryReceipt?.vendorId ?? "")} (
                    {formatDateId(primaryReceipt?.receiptDate)})
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setReceiptMode("new")}
                  className={`rounded-xl border-2 p-4 text-left transition-all cursor-pointer ${
                    receiptMode === "new"
                      ? "border-[#047857] bg-emerald-50/60"
                      : "border-slate-200 bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-slate-900">
                      Buat Faktur / Surat Baru
                    </span>
                    {receiptMode === "new" && (
                      <CheckCircle2 className="h-5 w-5 text-[#047857]" />
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Gunakan pilihan ini jika ada pengadaan baru dengan nomor
                    faktur berbeda.
                  </p>
                </button>
              </div>
            )}

            {receiptMode === "existing" && hasReceipts ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-2">
                <label className="block text-xs sm:text-sm font-bold text-slate-700">
                  Surat Penerimaan yang Dipilih:
                </label>
                {report.master.receipts.length > 1 ? (
                  <select
                    value={selectedReceiptId}
                    onChange={(e) => setSelectedReceiptId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                  >
                    {report.master.receipts.map((r) => (
                      <option key={r.id} value={r.id}>
                        Faktur: {r.invoiceNo} — {selectedVendorName(r.vendorId)}{" "}
                        ({formatDateId(r.receiptDate)})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-800">
                    <FileText className="h-4 w-4 text-[#047857]" />
                    <span>
                      No. Faktur{" "}
                      <strong className="font-mono">
                        {primaryReceipt.invoiceNo}
                      </strong>{" "}
                      dari{" "}
                      <strong>
                        {selectedVendorName(primaryReceipt.vendorId)}
                      </strong>{" "}
                      (Tanggal {formatDateId(primaryReceipt.receiptDate)})
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                      Tanggal Penerimaan *
                    </label>
                    <input
                      type="date"
                      required
                      value={receiptDate}
                      onChange={(e) => setReceiptDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs sm:text-sm font-bold text-slate-700">
                        Rekanan / CV *
                      </label>
                      {report.master.vendors.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setVendorMode((prev) =>
                              prev === "existing" ? "new" : "existing"
                            )
                          }
                          className="text-xs font-bold text-[#047857] hover:underline cursor-pointer"
                        >
                          {vendorMode === "existing"
                            ? "+ CV Baru"
                            : "← Pilih CV"}
                        </button>
                      )}
                    </div>
                    {vendorMode === "existing" ? (
                      <select
                        value={vendorId}
                        onChange={(e) => setVendorId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                      >
                        {report.master.vendors.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        required
                        placeholder="Contoh: CV. Sativa Jaya"
                        value={newVendorName}
                        onChange={(e) => setNewVendorName(e.target.value)}
                        className="w-full rounded-xl border border-[#047857] bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                      Nomor Faktur / Nota *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: 08/SJ/III/2026"
                      value={invoiceNo}
                      onChange={(e) => setInvoiceNo(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-[#047857] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                      Nomor BAST{" "}
                      <span className="font-normal text-slate-400">
                        (opsional)
                      </span>
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: 61/BA/STP/BRIDA/2026"
                      value={bastNo}
                      onChange={(e) => setBastNo(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-[#047857] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowExtraDocDetails((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#047857] cursor-pointer"
                  >
                    {showExtraDocDetails ? (
                      <>
                        <ChevronUp className="h-4 w-4" />
                        Sembunyikan Detail Surat Tambahan
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-4 w-4" />
                        Detail Tambahan (No. SP, Tanggal Berbeda, Catatan) —
                        Opsional
                      </>
                    )}
                  </button>

                  {showExtraDocDetails && (
                    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs sm:text-sm">
                      {vendorMode === "new" && (
                        <div>
                          <label className="font-semibold text-slate-600 block mb-1">
                            Kota / Alamat CV Baru
                          </label>
                          <input
                            type="text"
                            value={newVendorAddress}
                            onChange={(e) =>
                              setNewVendorAddress(e.target.value)
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                          />
                        </div>
                      )}
                      <div>
                        <label className="font-semibold text-slate-600 block mb-1">
                          Nomor Surat Pesanan (SP)
                        </label>
                        <input
                          type="text"
                          placeholder="59/PES/BRIDA/2026"
                          value={orderNo}
                          onChange={(e) => setOrderNo(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-600 block mb-1">
                          Tanggal SP
                        </label>
                        <input
                          type="date"
                          value={orderDate}
                          onChange={(e) => setOrderDate(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-600 block mb-1">
                          Tanggal Faktur (jika beda)
                        </label>
                        <input
                          type="date"
                          value={invoiceDate}
                          onChange={(e) => setInvoiceDate(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-600 block mb-1">
                          Tanggal BAST (jika beda)
                        </label>
                        <input
                          type="date"
                          value={bastDate}
                          onChange={(e) => setBastDate(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="font-semibold text-slate-600 block mb-1">
                          Catatan / Keterangan
                        </label>
                        <input
                          type="text"
                          placeholder="Contoh: Pengadaan Barang Persediaan Semester I"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* LANGKAH 2: KARTU BARANG & PEMBAGIAN KE UNIT KERJA */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B2545] text-white text-sm font-extrabold">
                  2
                </span>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Langkah 2 — Kartu Barang & Pembagian ke Unit Kerja
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Isi rincian barang masuk sekaligus pembagian ke BRIDA, UPTB
                    SSTP, atau UPTB KRS pada setiap kartu.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setRows((prev) => [...prev, createEmptyRow(report.budgetYear)])
                }
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer self-start"
              >
                <Plus className="h-4 w-4 text-[#047857]" />
                Tambah Barang Lainnya
              </button>
            </div>

            <div className="space-y-4">
              {rows.map((row, idx) => {
                const comp = rowComputed[idx];
                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border-2 p-4 sm:p-5 space-y-4 transition-colors ${
                      comp.isOver
                        ? "border-rose-300 bg-rose-50/30"
                        : "border-slate-200 bg-slate-50/50"
                    }`}
                  >
                    {/* Card Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-extrabold text-white">
                          Barang #{idx + 1}
                        </span>
                        {existingItems.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              toggleRowItemMode(
                                idx,
                                row.itemMode === "new" ? "existing" : "new"
                              )
                            }
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-bold text-[#047857] hover:bg-emerald-50 cursor-pointer"
                          >
                            {row.itemMode === "new"
                              ? "Pilih dari Daftar Barang"
                              : "+ Ketik Barang Baru"}
                          </button>
                        )}
                      </div>

                      {rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setRows((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus Kartu
                        </button>
                      )}
                    </div>

                    {/* Top Grid: Item Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                      {row.itemMode === "existing" && existingItems.length > 0 ? (
                        <div className="sm:col-span-2 lg:col-span-3">
                          <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1">
                            Pilih Barang (Tersedia di Master) *
                          </label>
                          <select
                            value={row.itemId ?? ""}
                            onChange={(e) =>
                              handleExistingRowItemChange(idx, e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                          >
                            {existingItems.map((it) => (
                              <option key={it.itemId} value={it.itemId}>
                                {it.name} ({it.specification} • {it.unit}) —
                                Sisa Stok: {it.remainingQty}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <>
                          <div className="sm:col-span-2 lg:col-span-2">
                            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1">
                              Nama Barang *
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="Contoh: Box Panel 40 x 60"
                              value={row.name ?? ""}
                              onChange={(e) =>
                                updateRow(idx, { name: e.target.value })
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1">
                              Merek / Ukuran
                            </label>
                            <input
                              type="text"
                              placeholder="Contoh: Fort / Schneider"
                              value={row.specification ?? ""}
                              onChange={(e) =>
                                updateRow(idx, {
                                  specification: e.target.value,
                                })
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#047857] focus:outline-none"
                            />
                          </div>
                        </>
                      )}

                      <div>
                        <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1">
                          Satuan
                        </label>
                        {row.itemMode === "existing" ? (
                          <div className="rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-bold text-slate-700">
                            {comp.unitLabel}
                          </div>
                        ) : (
                          <UnitSelect
                            value={row.unit}
                            onChange={(nextUnit) =>
                              updateRow(idx, { unit: nextUnit })
                            }
                            options={availableUnits}
                            onAddCustomUnit={handleAddCustomUnit}
                          />
                        )}
                      </div>

                      <div>
                        <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1">
                          Harga Satuan (Rp)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={row.unitPrice}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) =>
                            updateRow(idx, {
                              unitPrice: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 focus:border-[#047857] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1">
                          Jumlah Masuk {row.itemMode === "existing" ? "(+)" : "*"}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={row.incomingQty}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) =>
                            handleRowIncomingChange(
                              idx,
                              Number(e.target.value),
                              comp.existingRef?.remainingQty ?? 0
                            )
                          }
                          className="w-full rounded-xl border-2 border-[#047857] bg-white px-3.5 py-2.5 text-sm font-extrabold text-slate-900 focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Bottom Sub-box: Auto-balancing Unit Distribution */}
                    <UnitAllocationPanel
                      title="Pembagian ke Unit Kerja Penerima"
                      availablePool={comp.availablePool}
                      unitLabel={comp.unitLabel}
                      allocation={{
                        qtyBrida: comp.qBrida,
                        qtySstp: comp.qSstp,
                        qtyKrs: comp.qKrs,
                      }}
                      onChangeUnit={(field, nextValue) =>
                        handleRowUnitChange(
                          idx,
                          field,
                          nextValue,
                          comp.availablePool
                        )
                      }
                      onSetAllBrida={() =>
                        updateRow(idx, {
                          qtyBrida: comp.availablePool,
                          qtySstp: 0,
                          qtyKrs: 0,
                        })
                      }
                      onSplitEvenly={() =>
                        updateRow(idx, splitEvenly(comp.availablePool))
                      }
                      onResetWarehouse={() =>
                        updateRow(idx, {
                          qtyBrida: 0,
                          qtySstp: 0,
                          qtyKrs: 0,
                        })
                      }
                    />

                    {/* Live Per-Card Summary */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs sm:text-sm">
                      <div className="font-semibold text-slate-600">
                        Total Harga Pengadaan:{" "}
                        <strong className="font-mono text-slate-900">
                          {formatRupiah(comp.subtotal)}
                        </strong>
                      </div>
                      <div
                        className={`font-bold ${
                          comp.isOver ? "text-rose-700" : "text-emerald-800"
                        }`}
                      >
                        Sisa Stok Gudang:{" "}
                        <span className="font-extrabold">
                          {comp.remaining} {comp.unitLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() =>
                setRows((prev) => [...prev, createEmptyRow(report.budgetYear)])
              }
              className="w-full rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 py-3 text-sm font-bold text-slate-700 hover:border-[#047857] hover:bg-emerald-50/40 hover:text-[#047857] transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Plus className="h-4 w-4" />+ Tambah Barang Lainnya dalam Pengisian
              Ini
            </button>
          </section>

          {/* LANGKAH 3: RINGKASAN & SIMPAN */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#047857] text-white text-sm font-extrabold">
                3
              </span>
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Langkah 3 — Ringkasan & Simpan Data
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  Periksa ringkasan di bawah sebelum menyimpan ke database.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-bold uppercase text-slate-500">
                  Jumlah Jenis Barang
                </div>
                <div className="mt-1 text-xl font-extrabold text-slate-900">
                  {rows.length} Item
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-bold uppercase text-slate-500">
                  Total Nilai Pengadaan
                </div>
                <div className="mt-1 text-xl font-extrabold text-slate-900">
                  {formatRupiah(totalCreateIncomingValue)}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-bold uppercase text-slate-500">
                  Total Pembagian Unit
                </div>
                <div className="mt-1 text-sm font-bold text-slate-800">
                  BRIDA: {totalCreateBrida} • SSTP: {totalCreateSstp} • KRS:{" "}
                  {totalCreateKrs}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-bold uppercase text-slate-500">
                  Sisa Stok Gudang
                </div>
                <div className="mt-1 text-xl font-extrabold text-[#047857]">
                  {formatNumber(totalCreateRemaining)} Satuan
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pt-2">
              <Link
                href={`/?semester=${report.semester}&year=${report.budgetYear}`}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={isPending || hasCreateViolation}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#047857] px-7 py-3.5 text-sm sm:text-base font-extrabold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Save className="h-5 w-5" />
                {isPending
                  ? "Menyimpan & Memperbarui Laporan..."
                  : hasCreateViolation
                  ? "Periksa Jumlah Pembagian Melebihi Stok"
                  : "Simpan Semua & Perbarui 6 Buku Laporan"}
              </button>
            </div>
          </section>
        </form>
      )}

      {/* =====================================================================
          MODE 2: UBAH / BAGIKAN BARANG YANG SUDAH ADA
         ===================================================================== */}
      {activeMode === "edit" && (
        <form
          onSubmit={handleSubmitEdit}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-6"
        >
          <div className="border-b border-slate-200 pb-4 space-y-3">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              Ubah Rincian Barang & Alokasi Unit Kerja
            </h2>
            <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                Pilih Barang yang Ingin Diubah:
              </label>
              <select
                value={selectedEditItemId}
                onChange={(e) => handleSelectEditItem(e.target.value)}
                className="w-full max-w-2xl rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm sm:text-base font-bold text-slate-900 focus:border-[#047857] focus:bg-white focus:outline-none"
              >
                {existingItems.map((it) => (
                  <option key={it.itemId} value={it.itemId}>
                    {it.sortOrder}. {it.name} ({it.specification} • {it.unit})
                    — Masuk: {it.incomingQty}, Sisa: {it.remainingQty}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                Nama Barang *
              </label>
              <input
                type="text"
                required
                value={editForm.name}
                onChange={(e) =>
                  setEditForm({ ...editForm, name: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                Merek / Ukuran
              </label>
              <input
                type="text"
                value={editForm.specification}
                onChange={(e) =>
                  setEditForm({ ...editForm, specification: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#047857] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                Satuan
              </label>
              <UnitSelect
                value={editForm.unit}
                onChange={(nextUnit) =>
                  setEditForm({ ...editForm, unit: nextUnit })
                }
                options={availableUnits}
                onAddCustomUnit={handleAddCustomUnit}
              />
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                Harga Satuan (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={500}
                value={editForm.unitPrice}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    unitPrice: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 focus:border-[#047857] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
            <div className="max-w-xs">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Total Barang Masuk
              </label>
              <input
                type="number"
                min={0}
                value={editForm.incomingQty}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) =>
                  handleEditIncomingChange(Number(e.target.value))
                }
                className="w-full rounded-xl border-2 border-[#047857] bg-white px-3.5 py-2.5 text-base font-extrabold text-slate-900 focus:outline-none"
              />
            </div>

            <UnitAllocationPanel
              title="Stok Masuk & Pembagian ke Unit Kerja"
              availablePool={sanitizeNonNegInt(
                Number(editForm.incomingQty) || 0
              )}
              unitLabel={editForm.unit}
              allocation={{
                qtyBrida: editForm.qtyBrida,
                qtySstp: editForm.qtySstp,
                qtyKrs: editForm.qtyKrs,
              }}
              onChangeUnit={handleEditUnitChange}
              onSetAllBrida={() =>
                setEditForm((prev) => ({
                  ...prev,
                  qtyBrida: sanitizeNonNegInt(Number(prev.incomingQty) || 0),
                  qtySstp: 0,
                  qtyKrs: 0,
                }))
              }
              onSplitEvenly={() =>
                setEditForm((prev) => ({
                  ...prev,
                  ...splitEvenly(Number(prev.incomingQty) || 0),
                }))
              }
              onResetWarehouse={() =>
                setEditForm((prev) => ({
                  ...prev,
                  qtyBrida: 0,
                  qtySstp: 0,
                  qtyKrs: 0,
                }))
              }
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200 text-sm">
              <div className="font-semibold text-slate-700">
                Total Nilai:{" "}
                <strong className="font-mono text-slate-900">
                  {formatRupiah(
                    (Number(editForm.incomingQty) || 0) *
                      (Number(editForm.unitPrice) || 0)
                  )}
                </strong>
              </div>
              <div
                className={`font-bold ${
                  editIsOver ? "text-rose-700" : "text-[#047857]"
                }`}
              >
                Sisa Stok Gudang:{" "}
                <span className="font-extrabold">
                  {editRemaining} {editForm.unit}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pt-2">
            <Link
              href={`/?semester=${report.semester}&year=${report.budgetYear}`}
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </Link>
            <button
              type="submit"
              disabled={isPending || editIsOver}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#047857] px-7 py-3 text-sm sm:text-base font-extrabold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Save className="h-5 w-5" />
              {isPending ? "Menyimpan Perubahan..." : "Simpan Perubahan Barang"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
