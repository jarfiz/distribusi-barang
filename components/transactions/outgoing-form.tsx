"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import {
  Plus,
  Trash2,
  Save,
  ArrowUpFromLine,
  AlertTriangle,
  ShieldAlert,
  ArrowDownToLine,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { toast } from "sonner";
import {
  createOutgoingShipmentAction,
  type OutgoingShipmentInput,
} from "@/lib/actions/transactions";
import type { ItemStockSummary } from "@/lib/services/inventory";
import { formatRupiah } from "@/lib/utils";

interface WorkUnitOption {
  id: string;
  name: string;
  fullName: string;
  alias: string;
}

export function OutgoingTransactionForm({
  items,
  workUnits,
  defaultSemester = 1,
  defaultYear = 2026,
}: {
  items: ItemStockSummary[];
  workUnits: WorkUnitOption[];
  defaultSemester?: number;
  defaultYear?: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showAdvanced, setShowAdvanced] = useState(false);

  const todayStr = new Date().toISOString().slice(0, 10);
  const availableItems = items.filter((i) => i.remainingQty > 0);
  const defaultItem = availableItems[0] ?? items[0];

  const { register, control, handleSubmit, setValue, reset } =
    useForm<OutgoingShipmentInput>({
      defaultValues: {
        shipmentDate: todayStr,
        sppbNo: "",
        sppbDate: "",
        workUnitId: workUnits[0]?.id ?? "unit-brida",
        deliveryDate: "",
        semester: defaultSemester,
        budgetYear: defaultYear,
        recipientName: "",
        notes: "",
        rows: [
          {
            itemId: defaultItem?.itemId ?? "",
            quantity: 1,
          },
        ],
      },
    });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "rows",
  });

  const watchedRows = useWatch({ control, name: "rows" });
  const stockMap = new Map(items.map((i) => [i.itemId, i]));

  // Aggregate total requested per item across all rows to detect over-allocation
  const requestedPerItem = new Map<string, number>();
  for (const row of watchedRows || []) {
    const qty = Number(row?.quantity) || 0;
    if (row?.itemId) {
      requestedPerItem.set(
        row.itemId,
        (requestedPerItem.get(row.itemId) ?? 0) + qty
      );
    }
  }

  let hasStockViolation = availableItems.length === 0;
  let totalEstimatedValue = 0;

  for (const row of watchedRows || []) {
    const item = stockMap.get(row?.itemId);
    const qty = Number(row?.quantity) || 0;
    if (item) {
      totalEstimatedValue += qty * item.unitPrice;
      const totalReqForThisItem = requestedPerItem.get(item.itemId) ?? 0;
      if (qty <= 0 || totalReqForThisItem > item.remainingQty) {
        hasStockViolation = true;
      }
    } else {
      hasStockViolation = true;
    }
  }

  const onSubmit = (data: OutgoingShipmentInput) => {
    if (hasStockViolation) {
      toast.error(
        "Tidak dapat menyimpan: Pastikan stok barang tersedia dan jumlah tidak melebihi sisa stok!"
      );
      return;
    }

    startTransition(async () => {
      const result = await createOutgoingShipmentAction(data);
      if (result.success) {
        toast.success(result.message);
        reset({
          shipmentDate: data.shipmentDate,
          sppbNo: "",
          sppbDate: "",
          workUnitId: workUnits[0]?.id ?? "unit-brida",
          deliveryDate: "",
          semester: defaultSemester,
          budgetYear: defaultYear,
          recipientName: "",
          notes: "",
          rows: [
            {
              itemId: defaultItem?.itemId ?? "",
              quantity: 1,
            },
          ],
        });
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-6"
    >
      {/* Header Ringkas */}
      <div className="border-b border-slate-200 pb-4">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
          <ArrowUpFromLine className="h-5 w-5 text-emerald-700" />
          Catat Penyaluran / Pengeluaran Barang (SPPB)
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Cukup pilih unit kerja, tanggal, nomor SPPB, dan barang yang diambil.
          Sistem otomatis menolak jika melebihi sisa stok.
        </p>
      </div>

      {/* Zero Stock Notice */}
      {availableItems.length === 0 && (
        <div className="rounded-xl border border-slate-300 bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-slate-700 space-y-0.5">
              <div className="font-bold text-slate-900">
                Belum Ada Sisa Stok yang Tersedia di Gudang
              </div>
              <p>
                Tambahkan stok barang masuk terlebih dahulu melalui menu{" "}
                <strong>Faktur Barang Masuk</strong> sebelum membuat SPPB baru.
              </p>
            </div>
          </div>
          <Link
            href="/transaksi/masuk"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition-colors self-start sm:self-center"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />+ Input Barang Masuk
          </Link>
        </div>
      )}

      {/* LANGKAH 1: 3 KOLOM INTI SAJA */}
      <div className="space-y-4">
        <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
          Langkah 1 — Tujuan Unit & Surat Penyaluran
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 1. Unit Kerja Penerima */}
          <div>
            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
              Unit Kerja Penerima *
            </label>
            <select
              {...register("workUnitId")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              {workUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Tanggal Penyaluran */}
          <div>
            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
              Tanggal Penyaluran *
            </label>
            <input
              type="date"
              {...register("shipmentDate")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          {/* 3. Nomor SPPB */}
          <div>
            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
              Nomor SPPB *
            </label>
            <input
              type="text"
              placeholder="Contoh: 000.2.3.1/04/SPPB/BRIDA.I.3/2026"
              {...register("sppbNo")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>
        </div>

        {/* Toggle Detail Opsional */}
        <div>
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-700 cursor-pointer"
          >
            {showAdvanced ? (
              <>
                <ChevronUp className="h-4 w-4" />
                Sembunyikan Detail Tambahan
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" />
                Isi Detail Tambahan (Nama Penerima, Tanggal Serah Berbeda,
                Triwulan, Catatan) — Opsional
              </>
            )}
          </button>

          {showAdvanced && (
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs sm:text-sm">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Nama Penerima / Pengurus Unit
                </label>
                <input
                  type="text"
                  placeholder="Subbagian Umum / Pengurus UPTB"
                  {...register("recipientName")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Tanggal SPPB (jika beda)
                </label>
                <input
                  type="date"
                  {...register("sppbDate")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Tanggal Penyerahan (jika beda)
                </label>
                <input
                  type="date"
                  {...register("deliveryDate")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Catatan Penyerahan
                </label>
                <input
                  type="text"
                  placeholder="Penyaluran Barang Persediaan"
                  {...register("notes")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* LANGKAH 2: BARANG YANG DISALURKAN */}
      <div className="space-y-3 pt-2 border-t border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
            Langkah 2 — Pilih Barang & Jumlah Disalurkan
          </div>
          <button
            type="button"
            onClick={() =>
              append({
                itemId: defaultItem?.itemId ?? "",
                quantity: 1,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer self-start"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-700" />
            Tambah Baris Barang
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[740px] text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-800 text-white font-semibold">
                <th className="py-2.5 px-3 w-12 text-center">No</th>
                <th className="py-2.5 px-3">Pilih Barang Persediaan</th>
                <th className="py-2.5 px-3 w-36 text-center">Stok Tersedia</th>
                <th className="py-2.5 px-3 w-28 text-center">Qty Keluar</th>
                <th className="py-2.5 px-3 w-40 text-right">Subtotal (Rp)</th>
                <th className="py-2.5 px-3 w-14 text-center">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {fields.map((field, index) => {
                const row = watchedRows?.[index];
                const selectedItem = stockMap.get(row?.itemId ?? "");
                const qty = Number(row?.quantity) || 0;
                const totalReqForItem = selectedItem
                  ? requestedPerItem.get(selectedItem.itemId) ?? 0
                  : 0;
                const isOverStock = selectedItem
                  ? totalReqForItem > selectedItem.remainingQty
                  : true;
                const subtotal = qty * (selectedItem?.unitPrice ?? 0);

                return (
                  <tr
                    key={field.id}
                    className={
                      isOverStock
                        ? "bg-rose-50/40"
                        : "bg-white hover:bg-slate-50/70"
                    }
                  >
                    <td className="py-3 px-3 text-center font-bold text-slate-500">
                      {index + 1}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={row?.itemId ?? ""}
                        onChange={(e) =>
                          setValue(`rows.${index}.itemId`, e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
                      >
                        {items.length === 0 ? (
                          <option value="">Belum ada barang di gudang</option>
                        ) : (
                          items.map((item) => (
                            <option key={item.itemId} value={item.itemId}>
                              {item.name} ({item.specification}) — Sisa:{" "}
                              {item.remainingQty} {item.unit}
                            </option>
                          ))
                        )}
                      </select>
                      {isOverStock && selectedItem && (
                        <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-rose-600">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Melebihi sisa stok! Tersedia:{" "}
                          {selectedItem.remainingQty} {selectedItem.unit}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {selectedItem ? (
                        <span
                          className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-bold ${
                            selectedItem.remainingQty > 0
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {selectedItem.remainingQty} {selectedItem.unit}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        min={1}
                        {...register(`rows.${index}.quantity`)}
                        className={`w-full rounded-lg border px-2.5 py-2 text-center font-bold focus:outline-none ${
                          isOverStock
                            ? "border-rose-400 bg-rose-50 text-rose-800"
                            : "border-slate-300 bg-white text-slate-900 focus:border-emerald-700"
                        }`}
                      />
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                      {formatRupiah(subtotal)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        disabled={fields.length <= 1}
                        onClick={() => remove(index)}
                        className="inline-flex items-center justify-center rounded-md p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 text-slate-900 font-extrabold border-t-2 border-slate-300">
                <td colSpan={4} className="py-3 px-4 text-right uppercase text-xs">
                  Total Nilai Penyaluran (SPPB)
                </td>
                <td className="py-3 px-3 text-right font-mono text-sm sm:text-base text-emerald-800">
                  {formatRupiah(totalEstimatedValue)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Footer Submit */}
      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={isPending || hasStockViolation}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-bold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {isPending
            ? "Memproses SPPB..."
            : hasStockViolation
            ? "Tidak Dapat Simpan (Cek Stok)"
            : "Simpan Penyaluran Barang"}
        </button>
      </div>
    </form>
  );
}
