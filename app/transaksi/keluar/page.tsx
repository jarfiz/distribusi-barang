import { Suspense } from "react";
import Link from "next/link";
import { FileSpreadsheet, ArrowDownToLine } from "lucide-react";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { OutgoingTransactionForm } from "@/components/transactions/outgoing-form";
import { formatDateId, formatRupiah } from "@/lib/utils";

async function OutgoingPageContent() {
  const report = await getFullInventoryReport(1, 2026);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Transaksi Barang Keluar (Penyaluran SPPB Unit Kerja)
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Salurkan Komponen ALE ke BRIDA Provinsi Sumsel, UPTB SSTP, atau UPTB
            KRS dengan validasi sisa stok real-time.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/transaksi/masuk"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowDownToLine className="h-3.5 w-3.5 text-blue-600" />
            Ke Form Barang Masuk
          </Link>
          <Link
            href="/laporan?tab=pengeluaran"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Lihat Buku Pengeluaran
          </Link>
        </div>
      </div>

      <OutgoingTransactionForm
        items={report.stockSummaries}
        workUnits={report.master.workUnits}
        defaultSemester={report.semester}
        defaultYear={report.budgetYear}
      />

      {/* History of Outgoing Shipments */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Riwayat Dokumen SPPB Pengeluaran Barang
            </h3>
            <p className="text-xs text-slate-500">
              {report.outgoingGroups.length} dokumen penyaluran tercatat pada
              Semester {report.semester} Tahun {report.budgetYear}
            </p>
          </div>
          <span className="text-xs font-bold text-amber-800 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
            Total Tersalurkan: {formatRupiah(report.metrics.totalOutgoingValue)}
          </span>
        </div>

        <div className="divide-y divide-slate-200">
          {report.outgoingGroups.map((group, gIdx) => {
            const nonZeroRows = group.rows.filter((r) => r.quantity > 0);
            return (
              <div key={group.shipmentId} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 rounded-xl p-3 border border-slate-200">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {gIdx + 1}. Unit Penerima:{" "}
                      <span className="text-blue-700">
                        {group.workUnitFullName}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      No. SPPB: {group.sppbNo} • Tgl Keluar:{" "}
                      {formatDateId(group.shipmentDate)} • Tgl Penyerahan:{" "}
                      {formatDateId(group.deliveryDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-slate-900">
                      Subtotal Unit: {formatRupiah(group.totalValue)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {nonZeroRows.length} jenis barang ({group.totalQuantity}{" "}
                      satuan)
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="text-slate-600 border-b border-slate-200">
                        <th className="py-1.5 px-2 w-12 text-center">
                          No Urut
                        </th>
                        <th className="py-1.5 px-2">Nama Barang</th>
                        <th className="py-1.5 px-2 text-center">Qty Keluar</th>
                        <th className="py-1.5 px-2 text-center">Satuan</th>
                        <th className="py-1.5 px-2 text-right">Harga Satuan</th>
                        <th className="py-1.5 px-2 text-right">Jumlah Harga</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {nonZeroRows.map((r) => (
                        <tr key={r.itemId} className="hover:bg-slate-50">
                          <td className="py-1.5 px-2 text-center text-slate-500">
                            {r.noUrut}
                          </td>
                          <td className="py-1.5 px-2 font-medium text-slate-900">
                            {r.itemName}{" "}
                            <span className="text-slate-400 font-normal">
                              ({r.specification})
                            </span>
                          </td>
                          <td className="py-1.5 px-2 text-center font-bold text-amber-700">
                            {r.quantity}
                          </td>
                          <td className="py-1.5 px-2 text-center text-slate-600">
                            {r.unit}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono">
                            {formatRupiah(r.unitPrice, false)}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono font-semibold">
                            {formatRupiah(r.totalPrice, false)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function OutgoingTransactionPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat halaman transaksi barang keluar...
        </div>
      }
    >
      <OutgoingPageContent />
    </Suspense>
  );
}
