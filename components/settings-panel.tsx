"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, RotateCcw, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import type { FullInventoryReport } from "@/lib/services/inventory";
import {
  deleteVendorAction,
  deleteWorkUnitAction,
  saveVendorAction,
  saveWorkUnitAction,
} from "@/lib/actions/crud";
import {
  clearAllDataForOfficialUseAction,
  resetDatabaseToInitialExcelAction,
} from "@/lib/actions/transactions";

export function SettingsPanel({ report }: { report: FullInventoryReport }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("si-bmd-sync-state", {
        detail: { semester: report.semester },
      })
    );
  }, [report.semester]);

  // Vendor CRUD state
  const [editingVendorId, setEditingVendorId] = useState<string | null>(null);
  const [vendorForm, setVendorForm] = useState({
    id: "",
    name: "",
    address: "Palembang",
    phone: "-",
  });

  // Work Unit CRUD state
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [unitForm, setUnitForm] = useState({
    id: "",
    name: "",
    fullName: "",
    alias: "",
  });

  const handleClearForOfficialUse = () => {
    if (
      !window.confirm(
        "KOSONGKAN DATA CONTOH (MULAI RESMI):\n\nApakah Bapak/Ibu yakin ingin menghapus 18 data contoh referensi & riwayat transaksinya agar tabel bersih (0 barang) dan siap diisi data resmi?"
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
        "MUAT DATA CONTOH REFERENSI:\n\nMuat kembali 18 barang contoh beserta Faktur & SPPB sesuai file Excel Semester I (Total Rp 7.516.000)?"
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs">
        <div className="text-xs font-bold uppercase tracking-wider text-[#047857]">
          Pengaturan Sistem & Master Data
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
          Kelola Rekanan CV, Unit Kerja, & Data Awal
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Atur daftar penyedia barang (CV), unit kerja penerima barang, serta
          reset data contoh untuk memulai penggunaan resmi.
        </p>
      </div>

      {/* 2-Column Master CRUD */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT: VENDORS */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Truck className="h-5 w-5 text-[#047857]" />
              Daftar Rekanan / CV Penyedia Barang
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tambah, ubah, atau hapus nama CV rekanan pengadaan.
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 space-y-3">
            <div className="text-xs font-bold uppercase text-slate-600">
              {editingVendorId ? "Ubah Data Rekanan" : "Tambah Rekanan / CV Baru"}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input
                type="text"
                placeholder="Nama CV / PT (mis. CV. Sativa Jaya)"
                value={vendorForm.name}
                onChange={(e) =>
                  setVendorForm({ ...vendorForm, name: e.target.value })
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold focus:border-[#047857] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Alamat / Kota (mis. Palembang)"
                value={vendorForm.address}
                onChange={(e) =>
                  setVendorForm({ ...vendorForm, address: e.target.value })
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 focus:border-[#047857] focus:outline-none"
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
                className="rounded-lg bg-[#047857] px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
              >
                {editingVendorId ? "Simpan Perubahan CV" : "+ Simpan CV Baru"}
              </button>
            </div>
          </div>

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
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-[#047857] hover:text-white cursor-pointer"
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!window.confirm(`Hapus rekanan "${v.name}"?`)) return;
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
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT: WORK UNITS */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#047857]" />
              Daftar Unit Kerja / Bagian Penerima
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola nama Unit Kerja / UPTB penerima barang.
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 space-y-3">
            <div className="text-xs font-bold uppercase text-slate-600">
              {editingUnitId ? "Ubah Unit Kerja" : "Tambah Unit Kerja Baru"}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-sm">
              <input
                type="text"
                placeholder="Nama Singkat (mis. UPTB SSTP)"
                value={unitForm.name}
                onChange={(e) =>
                  setUnitForm({ ...unitForm, name: e.target.value })
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold focus:border-[#047857] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Nama Lengkap di Laporan"
                value={unitForm.fullName}
                onChange={(e) =>
                  setUnitForm({ ...unitForm, fullName: e.target.value })
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 focus:border-[#047857] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Kode (BRIDA/SSTP/KRS)"
                value={unitForm.alias}
                onChange={(e) =>
                  setUnitForm({ ...unitForm, alias: e.target.value })
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono uppercase focus:border-[#047857] focus:outline-none"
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
                className="rounded-lg bg-[#047857] px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
              >
                {editingUnitId ? "Simpan Perubahan Unit" : "+ Simpan Unit Baru"}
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
                    <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-mono text-emerald-800">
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
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-[#047857] hover:text-white cursor-pointer"
                  >
                    Ubah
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
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* BOTTOM FULL-WIDTH CARD: OFFICIAL USE VS REFERENCE SEED RESET */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            Pengaturan Data Awal & Referensi
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Kosongkan data contoh ketika aplikasi siap dipakai secara resmi,
            atau muat kembali 18 data contoh sebagai bahan latihan.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm sm:text-base font-bold text-slate-900">
                Kosongkan Semua Barang & Transaksi (Mulai Resmi)
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                Menghapus seluruh daftar barang beserta riwayat penerimaan dan
                pengeluaran agar buku kerja bersih (0 barang). Daftar Unit Kerja
                (BRIDA, SSTP, KRS) tetap tersimpan.
              </p>
            </div>
            <div>
              <button
                type="button"
                disabled={isPending}
                onClick={handleClearForOfficialUse}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                Kosongkan Data & Mulai Resmi
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm sm:text-base font-bold text-slate-900">
                Muat Kembali 18 Data Contoh Referensi Excel
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                Memuat kembali 18 barang contoh beserta Faktur CV. Sativa Jaya
                dan SPPB senilai Rp 7.516.000 sesuai file Excel kedinasan.
              </p>
            </div>
            <div>
              <button
                type="button"
                disabled={isPending}
                onClick={handleLoadReferenceData}
                className="inline-flex items-center gap-2 rounded-xl bg-[#047857] px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" />
                Muat 18 Data Contoh Referensi
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
