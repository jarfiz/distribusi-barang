"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import {
  Plus,
  Trash2,
  Save,
  ArrowDownToLine,
  Sparkles,
  Building,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import {
  createIncomingReceiptAction,
  type IncomingReceiptInput,
} from "@/lib/actions/transactions";
import type { ItemStockSummary } from "@/lib/services/inventory";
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

  const todayStr = "2026-03-20";

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<IncomingReceiptInput>({
    defaultValues: {
      receiptDate: todayStr,
      vendorMode: "existing",
      vendorId: vendors[0]?.id ?? "",
      newVendorName: "",
      newVendorAddress: "Palembang",
      invoiceNo: "12/SJ/III/2026",
      invoiceDate: todayStr,
      bastNo: "75/BA/STP/BRIDA/2026",
      bastDate: todayStr,
      orderNo: "72/PES/BRIDA/2026",
      orderDate: "2026-03-18",
      semester: defaultSemester,
      budgetYear: defaultYear,
      notes: "Penambahan Persediaan Komponen ALE",
      rows: [
        {
          mode: items.length > 0 ? "existing" : "new",
          itemId: items[14]?.itemId ?? items[0]?.itemId ?? "",
          newItemName: "",
          newItemSpecification: "",
          newItemUnit: "Buah",
          quantity: 10,
          unitPrice: items[14]?.unitPrice ?? items[0]?.unitPrice ?? 25000,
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

  const handleQuickFillDemo = () => {
    const led12 = items.find((i) => i.name.includes("12 watt")) ?? items[0];
    const led36 = items.find((i) => i.name.includes("36 watt")) ?? items[1];
    const mcb = items.find((i) => i.name.includes("MCB 32")) ?? items[2];

    reset({
      receiptDate: "2026-03-25",
      vendorMode: "existing",
      vendorId: vendors[0]?.id ?? "",
      newVendorName: "",
      newVendorAddress: "Palembang",
      invoiceNo: "19/SJ/III/2026",
      invoiceDate: "2026-03-25",
      bastNo: "88/BA/STP/BRIDA/2026",
      bastDate: "2026-03-25",
      orderNo: "85/PES/BRIDA/2026",
      orderDate: "2026-03-23",
      semester: defaultSemester,
      budgetYear: defaultYear,
      notes: "Pengadaan Tahap II Komponen ALE CV. Sativa Jaya",
      rows: [
        {
          mode: "existing",
          itemId: led12?.itemId ?? "",
          newItemName: "",
          newItemSpecification: "",
          newItemUnit: "Buah",
          quantity: 15,
          unitPrice: led12?.unitPrice ?? 25000,
        },
        {
          mode: "existing",
          itemId: led36?.itemId ?? "",
          newItemName: "",
          newItemSpecification: "",
          newItemUnit: "Buah",
          quantity: 10,
          unitPrice: led36?.unitPrice ?? 55000,
        },
        {
          mode: "existing",
          itemId: mcb?.itemId ?? "",
          newItemName: "",
          newItemSpecification: "",
          newItemUnit: "Buah",
          quantity: 2,
          unitPrice: mcb?.unitPrice ?? 530000,
        },
      ],
    });
    toast.info(
      "Contoh data restock Faktur CV. Sativa Jaya berhasil diisi! Klik Simpan untuk memproses."
    );
  };

  const onSubmit = (data: IncomingReceiptInput) => {
    startTransition(async () => {
      const result = await createIncomingReceiptAction(data);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-6"
    >
      {/* Top Form Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ArrowDownToLine className="h-5 w-5 text-emerald-700" />
            Pintu 1: Form Penerimaan Barang (Faktur & BAST Masuk)
          </h2>
          <p className="text-xs text-slate-500">
            Sekali input di sini otomatis mengisi{" "}
            <strong className="text-slate-700">Buku Penerimaan</strong>,{" "}
            <strong className="text-slate-700">Kartu Barang</strong>,{" "}
            <strong className="text-slate-700">Kartu Persediaan</strong>,{" "}
            <strong className="text-slate-700">Buku Pakai Habis</strong>, dan{" "}
            <strong className="text-slate-700">Rekap Triwulan</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={handleQuickFillDemo}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer self-start"
        >
          <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
          Isi Contoh Faktur Restock
        </button>
      </div>

      {/* Section 1: Dokumen & Rekanan */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Rekanan / Vendor */}
        <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Building className="h-3.5 w-3.5 text-blue-700" />
              Penyedia / Rekanan
            </label>
            <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setValue("vendorMode", "existing")}
                className={`rounded px-2 py-0.5 font-medium cursor-pointer ${
                  watchedVendorMode === "existing"
                    ? "bg-emerald-700 text-white"
                    : "text-slate-600"
                }`}
              >
                Pilih Rekanan
              </button>
              <button
                type="button"
                onClick={() => setValue("vendorMode", "new")}
                className={`rounded px-2 py-0.5 font-medium cursor-pointer ${
                  watchedVendorMode === "new"
                    ? "bg-emerald-700 text-white"
                    : "text-slate-600"
                }`}
              >
                + Rekanan Baru
              </button>
            </div>
          </div>

          {watchedVendorMode === "existing" ? (
            <div>
              <select
                {...register("vendorId")}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} {v.address ? `(${v.address})` : ""}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Nama CV / PT Penyedia (mis. CV. Sativa Jaya)"
                {...register("newVendorName")}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <input
                type="text"
                placeholder="Alamat / Kota (mis. Palembang)"
                {...register("newVendorAddress")}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Periode & Tanggal Terima */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
            Tanggal Terima & Periode
          </label>
          <div className="grid grid-cols-2 gap-2">
            <div className="col-span-2">
              <input
                type="date"
                {...register("receiptDate")}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
              />
            </div>
            <div>
              <select
                {...register("semester")}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option value={1}>Semester I</option>
                <option value={2}>Semester II</option>
              </select>
            </div>
            <div>
              <input
                type="number"
                {...register("budgetYear")}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Nomor Faktur, BAST, dan Surat Pesanan */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 p-4 space-y-2">
          <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-blue-600" />
            Dokumen Faktur
          </div>
          <div>
            <label className="text-[11px] text-slate-500">Nomor Faktur</label>
            <input
              type="text"
              placeholder="08/SJ/III/2026"
              {...register("invoiceNo")}
              className="mt-0.5 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-500">Tanggal Faktur</label>
            <input
              type="date"
              {...register("invoiceDate")}
              className="mt-0.5 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4 space-y-2">
          <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-emerald-600" />
            Bukti Penerimaan (BAST)
          </div>
          <div>
            <label className="text-[11px] text-slate-500">
              Nomor BAST Pekerjaan
            </label>
            <input
              type="text"
              placeholder="61/BA/STP/BRIDA/2026"
              {...register("bastNo")}
              className="mt-0.5 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-500">Tanggal BAST</label>
            <input
              type="date"
              {...register("bastDate")}
              className="mt-0.5 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4 space-y-2">
          <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-amber-600" />
            Surat Pesanan (SP / Kontrak)
          </div>
          <div>
            <label className="text-[11px] text-slate-500">
              Nomor SP / Kontrak
            </label>
            <input
              type="text"
              placeholder="59/PES/BRIDA/2026"
              {...register("orderNo")}
              className="mt-0.5 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-500">
              Tanggal SP / Kontrak
            </label>
            <input
              type="date"
              {...register("orderDate")}
              className="mt-0.5 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Section 3: Dynamic Item Rows */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Daftar Barang Masuk (Komponen ALE)
            </h3>
            <p className="text-xs text-slate-500">
              Pilih dari master barang yang sudah ada atau klik &ldquo;+ Barang
              Baru&rdquo; jika item belum terdaftar.
            </p>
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Baris Barang
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 font-semibold">
                <th className="py-2.5 px-3 w-10 text-center">No</th>
                <th className="py-2.5 px-3 w-36">Tipe Input</th>
                <th className="py-2.5 px-3">Nama Barang & Spesifikasi/Merk</th>
                <th className="py-2.5 px-3 w-28 text-center">Kuantitas</th>
                <th className="py-2.5 px-3 w-40 text-right">
                  Harga Satuan (Rp)
                </th>
                <th className="py-2.5 px-3 w-40 text-right">
                  Jumlah Harga (Rp)
                </th>
                <th className="py-2.5 px-3 w-14 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {fields.map((field, index) => {
                const row = watchedRows?.[index];
                const rowMode = row?.mode ?? "existing";
                const qty = Number(row?.quantity) || 0;
                const price = Number(row?.unitPrice) || 0;
                const subtotal = qty * price;
                const selectedItem = items.find(
                  (i) => i.itemId === row?.itemId
                );

                return (
                  <tr key={field.id} className="bg-white hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 text-center font-semibold text-slate-500">
                      {index + 1}
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        {...register(`rows.${index}.mode`)}
                        className="w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-700"
                      >
                        <option value="existing">Master Barang</option>
                        <option value="new">+ Barang Baru</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      {rowMode === "existing" ? (
                        <div className="space-y-1">
                          <select
                            value={row?.itemId ?? ""}
                            onChange={(e) =>
                              handleItemSelectChange(index, e.target.value)
                            }
                            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
                          >
                            {items.map((item) => (
                              <option key={item.itemId} value={item.itemId}>
                                {item.sortOrder}. {item.name} ({item.specification}{" "}
                                • {item.unit}) — Stok: {item.remainingQty}
                              </option>
                            ))}
                          </select>
                          {selectedItem && (
                            <div className="text-[11px] text-slate-500">
                              Merk: <strong>{selectedItem.specification}</strong>{" "}
                              • Satuan: <strong>{selectedItem.unit}</strong> •
                              Stok Saat Ini:{" "}
                              <strong>
                                {selectedItem.remainingQty} {selectedItem.unit}
                              </strong>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            placeholder="Nama Barang Baru"
                            {...register(`rows.${index}.newItemName`)}
                            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="text"
                            placeholder="Merk / Spesifikasi"
                            {...register(`rows.${index}.newItemSpecification`)}
                            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="text"
                            placeholder="Satuan (Buah/Meter/Set)"
                            {...register(`rows.${index}.newItemUnit`)}
                            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min={1}
                        {...register(`rows.${index}.quantity`)}
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-center font-semibold text-slate-900"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min={0}
                        step="500"
                        {...register(`rows.${index}.unitPrice`)}
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-right font-mono text-slate-900"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {formatRupiah(subtotal)}
                    </td>
                    <td className="py-2.5 px-3 text-center">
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
              <tr className="bg-slate-900 text-white font-bold">
                <td colSpan={5} className="py-3 px-4 text-right uppercase">
                  Total Nilai Faktur Penerimaan
                </td>
                <td className="py-3 px-3 text-right font-mono text-sm text-emerald-300">
                  {formatRupiah(grandTotal)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Notes & Submit */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Catatan / Keterangan tambahan (opsional)..."
            {...register("notes")}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800"
          />
          {errors.root && (
            <p className="mt-1 text-xs text-rose-600">{errors.root.message}</p>
          )}
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {isPending
            ? "Menyimpan Transaksi..."
            : "Simpan Penerimaan Barang"}
        </button>
      </div>
    </form>
  );
}
