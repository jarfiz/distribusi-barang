"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import {
  Plus,
  Trash2,
  Save,
  ArrowDownToLine,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { toast } from "sonner";
import {
  createIncomingReceiptAction,
  type IncomingReceiptInput,
} from "@/lib/actions/transactions";
import type { ItemStockSummary } from "@/lib/services/inventory";
import {
  DEFAULT_UNIT_OPTIONS,
  mergeUnitOptions,
  UnitSelect,
} from "@/components/ui/unit-select";
import { formatRupiah } from "@/lib/utils";

interface VendorOption {
  id: string;
  name: string;
  address: string | null;
}

export function IncomingTransactionForm({
  items,
  vendors,
  defaultSemester = 1,
  defaultYear = 2026,
}: {
  items: ItemStockSummary[];
  vendors: VendorOption[];
  defaultSemester?: number;
  defaultYear?: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customUnits, setCustomUnits] = useState<string[]>([]);
  const availableUnits = mergeUnitOptions(
    DEFAULT_UNIT_OPTIONS,
    items.map((i) => i.unit),
    customUnits
  );
  const handleAddCustomUnit = (unit: string) => {
    setCustomUnits((prev) => mergeUnitOptions(prev, [unit]));
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  const { register, control, handleSubmit, setValue, reset } =
    useForm<IncomingReceiptInput>({
      defaultValues: {
        receiptDate: todayStr,
        vendorMode: vendors.length > 0 ? "existing" : "new",
        vendorId: vendors[0]?.id ?? "",
        newVendorName: "",
        newVendorAddress: "Palembang",
        invoiceNo: "",
        invoiceDate: "",
        bastNo: "",
        bastDate: "",
        orderNo: "",
        orderDate: "",
        semester: defaultSemester,
        budgetYear: defaultYear,
        notes: "",
        rows: [
          {
            mode: items.length > 0 ? "existing" : "new",
            itemId: items[0]?.itemId ?? "",
            newItemName: "",
            newItemSpecification: "",
            newItemUnit: "Buah",
            quantity: 1,
            unitPrice: items[0]?.unitPrice ?? 0,
          },
        ],
      },
    });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "rows",
  });

  const watchedVendorMode = useWatch({ control, name: "vendorMode" });
  const watchedRows = useWatch({ control, name: "rows" });

  const grandTotal = (watchedRows || []).reduce((acc, row) => {
    const qty = Number(row?.quantity) || 0;
    const price = Number(row?.unitPrice) || 0;
    return acc + qty * price;
  }, 0);

  const handleItemSelectChange = (index: number, selectedItemId: string) => {
    setValue(`rows.${index}.itemId`, selectedItemId);
    const found = items.find((i) => i.itemId === selectedItemId);
    if (found) {
      setValue(`rows.${index}.unitPrice`, found.unitPrice);
    }
  };

  const toggleRowMode = (index: number, nextMode: "existing" | "new") => {
    setValue(`rows.${index}.mode`, nextMode);
    if (nextMode === "existing" && items[0]) {
      setValue(`rows.${index}.itemId`, items[0].itemId);
      setValue(`rows.${index}.unitPrice`, items[0].unitPrice);
    }
  };

  const onSubmit = (data: IncomingReceiptInput) => {
    startTransition(async () => {
      const result = await createIncomingReceiptAction(data);
      if (result.success) {
        toast.success(result.message);
        reset({
          receiptDate: data.receiptDate,
          vendorMode: vendors.length > 0 ? "existing" : "new",
          vendorId: vendors[0]?.id ?? data.vendorId,
          newVendorName: "",
          newVendorAddress: "Palembang",
          invoiceNo: "",
          invoiceDate: "",
          bastNo: "",
          bastDate: "",
          orderNo: "",
          orderDate: "",
          semester: defaultSemester,
          budgetYear: defaultYear,
          notes: "",
          rows: [
            {
              mode: items.length > 0 ? "existing" : "new",
              itemId: items[0]?.itemId ?? "",
              newItemName: "",
              newItemSpecification: "",
              newItemUnit: "Buah",
              quantity: 1,
              unitPrice: items[0]?.unitPrice ?? 0,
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
      {/* Header Singkat */}
      <div className="border-b border-slate-200 pb-4">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
          <ArrowDownToLine className="h-5 w-5 text-emerald-700" />
          Catat Penerimaan Barang Masuk
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Cukup isi 4 kolom utama dan daftar barang di bawah. Tanggal Faktur &
          BAST otomatis mengikuti tanggal penerimaan.
        </p>
      </div>

      {/* LANGKAH 1: 4 KOLOM INTI SAJA */}
      <div className="space-y-4">
        <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
          Langkah 1 — Data Faktur & Penyedia Barang
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. Tanggal */}
          <div>
            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
              Tanggal Penerimaan *
            </label>
            <input
              type="date"
              {...register("receiptDate")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          {/* 2. Rekanan / CV */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs sm:text-sm font-bold text-slate-700">
                Rekanan / CV *
              </label>
              {vendors.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setValue(
                      "vendorMode",
                      watchedVendorMode === "existing" ? "new" : "existing"
                    )
                  }
                  className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  {watchedVendorMode === "existing"
                    ? "+ CV Baru"
                    : "← Pilih CV"}
                </button>
              )}
            </div>

            {watchedVendorMode === "existing" ? (
              <select
                {...register("vendorId")}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                placeholder="Nama CV (mis. CV. Sativa Jaya)"
                {...register("newVendorName")}
                className="w-full rounded-lg border border-emerald-600 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:outline-none"
              />
            )}
          </div>

          {/* 3. Nomor Faktur */}
          <div>
            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
              Nomor Faktur *
            </label>
            <input
              type="text"
              placeholder="Contoh: 08/SJ/III/2026"
              {...register("invoiceNo")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          {/* 4. Nomor BAST */}
          <div>
            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
              Nomor BAST{" "}
              <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <input
              type="text"
              placeholder="Contoh: 61/BA/STP/BRIDA/2026"
              {...register("bastNo")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>
        </div>

        {/* Toggle Detail Tambahan Opsional */}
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
                Isi Detail Surat Tambahan (No. SP, Tanggal Berbeda, Catatan) —
                Opsional
              </>
            )}
          </button>

          {showAdvanced && (
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs sm:text-sm">
              {watchedVendorMode === "new" && (
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Kota / Alamat CV Baru
                  </label>
                  <input
                    type="text"
                    placeholder="Palembang"
                    {...register("newVendorAddress")}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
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
                  {...register("orderNo")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Tanggal SP / Kontrak
                </label>
                <input
                  type="date"
                  {...register("orderDate")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Tanggal Faktur (jika beda)
                </label>
                <input
                  type="date"
                  {...register("invoiceDate")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Tanggal BAST (jika beda)
                </label>
                <input
                  type="date"
                  {...register("bastDate")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Semester & Tahun
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    {...register("semester")}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                  >
                    <option value={1}>Semester I</option>
                    <option value={2}>Semester II</option>
                  </select>
                  <input
                    type="number"
                    {...register("budgetYear")}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="font-semibold text-slate-600 block mb-1">
                  Catatan / Keterangan
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Pengadaan Barang Persediaan Tahap II"
                  {...register("notes")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* LANGKAH 2: DAFTAR BARANG MASUK RINGKAS */}
      <div className="space-y-3 pt-2 border-t border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
            Langkah 2 — Daftar Barang Masuk
          </div>
          <button
            type="button"
            onClick={() =>
              append({
                mode: items.length > 0 ? "existing" : "new",
                itemId: items[0]?.itemId ?? "",
                newItemName: "",
                newItemSpecification: "",
                newItemUnit: "Buah",
                quantity: 1,
                unitPrice: items[0]?.unitPrice ?? 0,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer self-start"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-700" />
            Tambah Baris Barang
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[760px] text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-800 text-white font-semibold">
                <th className="py-2.5 px-3 w-12 text-center">No</th>
                <th className="py-2.5 px-3">Barang</th>
                <th className="py-2.5 px-3 w-28 text-center">Qty</th>
                <th className="py-2.5 px-3 w-40 text-right">
                  Harga Satuan (Rp)
                </th>
                <th className="py-2.5 px-3 w-40 text-right">Subtotal (Rp)</th>
                <th className="py-2.5 px-3 w-14 text-center">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {fields.map((field, index) => {
                const row = watchedRows?.[index];
                const rowMode = row?.mode ?? "existing";
                const qty = Number(row?.quantity) || 0;
                const price = Number(row?.unitPrice) || 0;
                const subtotal = qty * price;

                return (
                  <tr key={field.id} className="bg-white hover:bg-slate-50/70">
                    <td className="py-3 px-3 text-center font-bold text-slate-500">
                      {index + 1}
                    </td>
                    <td className="py-3 px-3 space-y-2">
                      {rowMode === "existing" && items.length > 0 ? (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <select
                            value={row?.itemId ?? ""}
                            onChange={(e) =>
                              handleItemSelectChange(index, e.target.value)
                            }
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
                          >
                            {items.map((item) => (
                              <option key={item.itemId} value={item.itemId}>
                                {item.name} ({item.specification} • {item.unit})
                                — Stok: {item.remainingQty}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => toggleRowMode(index, "new")}
                            className="shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                          >
                            + Barang Baru
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                            <input
                              type="text"
                              placeholder="Nama Barang Baru *"
                              {...register(`rows.${index}.newItemName`)}
                              className="sm:col-span-3 rounded-lg border border-emerald-600 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium focus:outline-none"
                            />
                            <input
                              type="text"
                              placeholder="Merek (opsional)"
                              {...register(`rows.${index}.newItemSpecification`)}
                              className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:text-sm focus:border-emerald-700 focus:outline-none"
                            />
                            <UnitSelect
                              compact
                              value={watchedRows?.[index]?.newItemUnit ?? "Buah"}
                              onChange={(nextUnit) =>
                                setValue(`rows.${index}.newItemUnit`, nextUnit)
                              }
                              options={availableUnits}
                              onAddCustomUnit={handleAddCustomUnit}
                            />
                          </div>
                          {items.length > 0 && (
                            <button
                              type="button"
                              onClick={() => toggleRowMode(index, "existing")}
                              className="text-xs font-semibold text-slate-500 hover:text-emerald-700 cursor-pointer"
                            >
                              ← Pilih dari daftar barang yang sudah ada
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        min={1}
                        {...register(`rows.${index}.quantity`)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-center font-bold text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        min={0}
                        step="500"
                        {...register(`rows.${index}.unitPrice`)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-right font-mono text-slate-900 focus:border-emerald-700 focus:outline-none"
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
                        title="Hapus baris"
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
                  Total Nilai Penerimaan
                </td>
                <td className="py-3 px-3 text-right font-mono text-sm sm:text-base text-emerald-800">
                  {formatRupiah(grandTotal)}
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
          disabled={isPending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-bold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {isPending ? "Menyimpan Transaksi..." : "Simpan Transaksi Penerimaan"}
        </button>
      </div>
    </form>
  );
}
