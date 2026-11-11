"use client";

import { useTransition } from "react";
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
  Building2,
  ArrowDownToLine,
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

  const availableItems = items.filter((i) => i.remainingQty > 0);
  const defaultItem = availableItems[0] ?? items[0];

  const { register, control, handleSubmit, setValue } =
    useForm<OutgoingShipmentInput>({
      defaultValues: {
        shipmentDate: "2026-03-26",
        sppbNo: "000.2.3.1/04/SPPB/BRIDA.I.3/2026",
        sppbDate: "2026-03-26",
        workUnitId: workUnits[0]?.id ?? "unit-brida",
        deliveryDate: "2026-03-27",
        quarter: 1,
        semester: defaultSemester,
        budgetYear: defaultYear,
        recipientName: "Pengurus Barang Unit Kerja",
        notes: "Penyaluran Komponen ALE",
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

  // Calculate total requested per item across all rows to detect multi-row over-allocation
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

  let hasStockViolation = false;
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
        "Tidak dapat menyimpan: Kuantitas keluar melebihi sisa stok yang tersedia!"
      );
      return;
    }

    startTransition(async () => {
      const result = await createOutgoingShipmentAction(data);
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
      {/* Form Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ArrowUpFromLine className="h-5 w-5 text-emerald-700" />
            Pintu 2: Form Pengeluaran / Penyaluran Barang (SPPB)
          </h2>
          <p className="text-xs text-slate-500">
            Pilih Unit Kerja Penerima ({" "}
            <strong className="text-slate-700">BRIDA Provinsi Sumsel</strong>,{" "}
            <strong className="text-slate-700">UPTB SSTP</strong>, atau{" "}
            <strong className="text-slate-700">UPTB KRS</strong> ). Sistem
            otomatis memblokir pengeluaran apabila melebihi sisa stok fisik.
          </p>
        </div>
      </div>

      {/* Zero Stock Banner if all initial stock is already distributed */}
      {availableItems.length === 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 space-y-1">
              <div className="font-bold text-sm">
                Seluruh Stok Faktur Awal (Rp 7.516.000) Saat Ini Telah Habis
                Tersalurkan (Sisa Stok = 0)
              </div>
              <p>
                Pada buku kedinasan awal, seluruh 18 item dari CV. Sativa Jaya
                telah disalurkan ke BRIDA, UPTB SSTP, dan UPTB KRS sehingga sisa
                stok = 0. Untuk menguji pengeluaran baru, silakan{" "}
                <strong>input Barang Masuk (Restock)</strong> terlebih dahulu,
                atau coba klik Simpan di bawah untuk melihat{" "}
                <strong>proteksi blokir stok otomatis</strong>.
              </p>
            </div>
          </div>
          <Link
            href="/transaksi/masuk"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 transition-colors self-start sm:self-center"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />+ Restock Barang Masuk
          </Link>
        </div>
      )}

      {/* Header Fields */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-amber-600" />
            Unit Kerja Penerima (Untuk Bagian)
          </label>
          <select
            {...register("workUnitId")}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-amber-600 focus:outline-none"
          >
            {workUnits.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} — ({u.fullName})
              </option>
            ))}
          </select>
          <div>
            <label className="text-[11px] text-slate-500">
              Nama Penerima / Pengurus Unit
            </label>
            <input
              type="text"
              placeholder="Subbagian Umum / Pengurus Barang UPTB"
              {...register("recipientName")}
              className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4 space-y-2">
          <div className="text-xs font-bold text-slate-700">
            Surat Perintah Penyaluran Barang (SPPB)
          </div>
          <div>
            <label className="text-[11px] text-slate-500">Nomor SPPB</label>
            <input
              type="text"
              placeholder="000.2.3.1/04/SPPB/BRIDA.I.3/2026"
              {...register("sppbNo")}
              className="mt-0.5 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-slate-500">
                Tanggal SPPB
              </label>
              <input
                type="date"
                {...register("sppbDate")}
                className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">
                Triwulan (TW)
              </label>
              <select
                {...register("quarter")}
                className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                <option value={1}>Triwulan I</option>
                <option value={2}>Triwulan II</option>
                <option value={3}>Triwulan III</option>
                <option value={4}>Triwulan IV</option>
              </select>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4 space-y-2">
          <div className="text-xs font-bold text-slate-700">
            Tanggal Pengeluaran & Penyerahan
          </div>
          <div>
            <label className="text-[11px] text-slate-500">
              Tanggal Dikeluarkan
            </label>
            <input
              type="date"
              {...register("shipmentDate")}
              className="mt-0.5 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-500">
              Tanggal Penyerahan Barang
            </label>
            <input
              type="date"
              {...register("deliveryDate")}
              className="mt-0.5 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Dynamic Rows with Real-time Stock Protection */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Daftar Barang yang Disalurkan
            </h3>
            <p className="text-xs text-slate-500">
              Harga satuan ditarik otomatis dari kartu persediaan barang.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              append({
                itemId: defaultItem?.itemId ?? "",
                quantity: 1,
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
                <th className="py-2.5 px-3">Pilih Barang (Master ALE)</th>
                <th className="py-2.5 px-3 w-36 text-center">
                  Sisa Stok Gudang
                </th>
                <th className="py-2.5 px-3 w-32 text-center">Qty Keluar</th>
                <th className="py-2.5 px-3 w-36 text-right">Harga Satuan</th>
                <th className="py-2.5 px-3 w-40 text-right">Jumlah Harga</th>
                <th className="py-2.5 px-3 w-14 text-center">Aksi</th>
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
                        ? "bg-rose-50/50"
                        : "bg-white hover:bg-slate-50/60"
                    }
                  >
                    <td className="py-2.5 px-3 text-center font-semibold text-slate-500">
                      {index + 1}
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={row?.itemId ?? ""}
                        onChange={(e) =>
                          setValue(`rows.${index}.itemId`, e.target.value)
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
                      >
                        {items.map((item) => (
                          <option key={item.itemId} value={item.itemId}>
                            {item.sortOrder}. {item.name} ({item.specification}) —
                            Sisa Stok: {item.remainingQty} {item.unit}
                          </option>
                        ))}
                      </select>
                      {isOverStock && selectedItem && (
                        <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Melebihi sisa stok! Tersedia:{" "}
                          {selectedItem.remainingQty} {selectedItem.unit},
                          diminta: {totalReqForItem} {selectedItem.unit}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {selectedItem ? (
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            selectedItem.remainingQty > 0
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {selectedItem.remainingQty} {selectedItem.unit}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min={1}
                        {...register(`rows.${index}.quantity`)}
                        className={`w-full rounded-md border px-2.5 py-1.5 text-center font-bold ${
                          isOverStock
                            ? "border-rose-400 bg-rose-50 text-rose-800"
                            : "border-slate-300 bg-white text-slate-900"
                        }`}
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                      {selectedItem
                        ? formatRupiah(selectedItem.unitPrice)
                        : "-"}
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
                  Total Nilai Penyaluran (SPPB)
                </td>
                <td className="py-3 px-3 text-right font-mono text-sm text-amber-300">
                  {formatRupiah(totalEstimatedValue)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Footer Submit */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Catatan penyerahan barang (opsional)..."
            {...register("notes")}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800"
          />
        </div>
        <button
          type="submit"
          disabled={isPending || hasStockViolation}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {isPending
            ? "Memproses SPPB..."
            : hasStockViolation
            ? "Diblokir: Qty Melebihi Sisa Stok"
            : "Simpan Pengeluaran Barang"}
        </button>
      </div>
    </form>
  );
}
