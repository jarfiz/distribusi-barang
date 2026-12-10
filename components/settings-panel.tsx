"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  RotateCcw,
  ShieldCheck,
  Tag,
  Trash2,
  Truck,
  User,
} from "lucide-react";
import { toast } from "sonner";
import type { FullInventoryReport } from "@/lib/services/inventory";
import {
  authClient,
  changeEmail,
  changePassword,
  updateUser,
} from "@/lib/auth-client";
import {
  deleteVendorAction,
  deleteWorkUnitAction,
  saveInventoryCategoryAction,
  saveVendorAction,
  saveWorkUnitAction,
} from "@/lib/actions/crud";
import {
  clearAllDataForOfficialUseAction,
  resetDatabaseToInitialExcelAction,
} from "@/lib/actions/transactions";

export function SettingsPanel({
  report,
  currentUser,
}: {
  report: FullInventoryReport;
  currentUser: { name: string; email: string };
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Account Profile & Email state
  const [activeEmail, setActiveEmail] = useState(currentUser.email);
  const [activeName, setActiveName] = useState(currentUser.name);
  const [profileForm, setProfileForm] = useState({
    name: currentUser.name,
    email: currentUser.email,
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Account Password state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("si-bmd-sync-state", {
        detail: { semester: report.semester },
      })
    );
  }, [report.semester]);

  // Category / Jenis Persediaan Universal state
  const [categoryForm, setCategoryForm] = useState({
    name: report.category.name,
    code: report.category.code,
  });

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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = profileForm.name.trim();
    const normalizedEmail = profileForm.email.trim().toLowerCase();

    if (!trimmedName) {
      toast.error("Nama pengurus/pengguna tidak boleh kosong.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      toast.error("Format alamat email tidak valid.");
      return;
    }

    const nameChanged = trimmedName !== activeName.trim();
    const emailChanged = normalizedEmail !== activeEmail.trim().toLowerCase();

    if (!nameChanged && !emailChanged) {
      toast.info("Tidak ada perubahan pada nama atau email login.");
      return;
    }

    setIsSavingProfile(true);
    try {
      if (nameChanged) {
        const resName = await updateUser({ name: trimmedName });
        if (resName.error) {
          toast.error(
            resName.error.message || "Gagal memperbarui nama pengguna."
          );
          return;
        }
        setActiveName(trimmedName);
      }

      if (emailChanged) {
        const resEmail = await changeEmail({ newEmail: normalizedEmail });
        if (resEmail.error) {
          toast.error(
            resEmail.error.message || "Gagal memperbarui alamat email login."
          );
          return;
        }
      }

      const refreshedSession = await authClient.getSession({
        fetchOptions: { cache: "no-store" },
      });
      const updatedUser = refreshedSession?.data?.user;

      if (emailChanged) {
        if (
          !updatedUser ||
          updatedUser.email.toLowerCase() !== normalizedEmail
        ) {
          toast.error(
            "Email tidak dapat diperbarui. Kemungkinan email tersebut sudah digunakan oleh akun lain."
          );
          return;
        }
        setActiveEmail(updatedUser.email);
        setProfileForm((prev) => ({
          ...prev,
          name: updatedUser.name || trimmedName,
          email: updatedUser.email,
        }));
      } else if (updatedUser) {
        setActiveName(updatedUser.name);
        setProfileForm((prev) => ({ ...prev, name: updatedUser.name }));
      }

      toast.success(
        emailChanged && nameChanged
          ? "Nama dan alamat email login berhasil diperbarui."
          : emailChanged
            ? "Alamat email login berhasil diperbarui."
            : "Nama pengguna berhasil diperbarui."
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memperbarui data akun."
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const { currentPassword, newPassword, confirmPassword } = passwordForm;

    if (!currentPassword) {
      toast.error("Masukkan kata sandi saat ini.");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Kata sandi baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }
    if (newPassword === currentPassword) {
      toast.error("Kata sandi baru harus berbeda dari kata sandi saat ini.");
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });

      if (res.error) {
        const code = res.error.code;
        if (code === "INVALID_PASSWORD") {
          toast.error("Kata sandi saat ini salah.");
        } else if (code === "PASSWORD_TOO_SHORT") {
          toast.error("Kata sandi baru terlalu pendek (minimal 6 karakter).");
        } else if (code === "PASSWORD_TOO_LONG") {
          toast.error("Kata sandi baru terlalu panjang.");
        } else {
          toast.error(res.error.message || "Gagal mengganti kata sandi.");
        }
        return;
      }

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      toast.success(
        "Kata sandi berhasil diperbarui! Sesi di perangkat lain telah keluar otomatis."
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat mengganti kata sandi."
      );
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs">
        <div className="text-xs font-bold uppercase tracking-wider text-[#047857]">
          Pengaturan Akun & Master Data
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
          Kelola Akun Login, Rekanan CV, Unit Kerja, & Data Awal
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Perbarui email dan kata sandi akun login Anda, atur daftar penyedia
          barang (CV) dan unit kerja penerima, serta reset data contoh untuk
          memulai penggunaan resmi.
        </p>
      </div>

      {/* 2-Column Account & Security Settings */}
      <section
        id="akun"
        className="grid grid-cols-1 lg:grid-cols-2 gap-6"
      >
        {/* LEFT: PROFILE & EMAIL */}
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4"
        >
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Mail className="h-5 w-5 text-[#047857]" />
              Ubah Nama & Email Login
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Perbarui identitas pengurus dan alamat email yang digunakan untuk
              masuk ke portal SI-BMD.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#047857]">
                Email Login Aktif Saat Ini
              </div>
              <div className="text-sm font-bold text-slate-900 truncate font-mono">
                {activeEmail}
              </div>
            </div>
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#047857]" />
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nama Pengurus / Pengguna
              </label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, name: e.target.value })
                  }
                  placeholder="Nama lengkap pengurus"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Alamat Email Login Baru
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={profileForm.email}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, email: e.target.value })
                  }
                  placeholder="nama@instansi.go.id"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isSavingProfile}
              className="rounded-lg bg-[#047857] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
            >
              {isSavingProfile
                ? "Menyimpan..."
                : "Simpan Perubahan Nama & Email"}
            </button>
          </div>
        </form>

        {/* RIGHT: CHANGE PASSWORD */}
        <form
          onSubmit={handleChangePassword}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4"
        >
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#047857]" />
              Ganti Kata Sandi (Password)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ubah kata sandi akun Anda secara berkala. Minimal 6 karakter dan
              wajib memasukkan kata sandi saat ini.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Kata Sandi Saat Ini
              </label>
              <div className="relative">
                <input
                  type={showCurrentPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      currentPassword: e.target.value,
                    })
                  }
                  placeholder="Masukkan kata sandi saat ini"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-3 pr-10 py-2 text-sm font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword((prev) => !prev)}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title={showCurrentPassword ? "Sembunyikan" : "Lihat sandi"}
                >
                  {showCurrentPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Kata Sandi Baru (Minimal 6 karakter)
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      newPassword: e.target.value,
                    })
                  }
                  placeholder="Masukkan kata sandi baru"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-3 pr-10 py-2 text-sm font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title={showNewPassword ? "Sembunyikan" : "Lihat sandi"}
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      confirmPassword: e.target.value,
                    })
                  }
                  placeholder="Ulangi kata sandi baru"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-3 pr-10 py-2 text-sm font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title={showConfirmPassword ? "Sembunyikan" : "Lihat sandi"}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isSavingPassword}
              className="rounded-lg bg-[#0B2545] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              {isSavingPassword ? "Memperbarui..." : "Perbarui Kata Sandi"}
            </button>
          </div>
        </form>
      </section>

      {/* CATEGORY / JENIS DISTRIBUSI BARANG UNIVERSAL */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const res = await saveInventoryCategoryAction(categoryForm);
            if (res.success) {
              toast.success(res.message);
              router.refresh();
            } else {
              toast.error(res.message);
            }
          });
        }}
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4"
      >
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Tag className="h-5 w-5 text-[#047857]" />
            Identitas Jenis / Kategori Distribusi Barang
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Sesuaikan nama bidang atau jenis barang yang dicatat (mis. Alat
            Tulis Kantor, Persediaan Pakai Habis, atau Alat Listrik). Judul
            ringkasan, kop 6 buku laporan, dan nama file Excel otomatis
            mengikuti pengaturan ini.
          </p>
        </div>

        {/* Preset Quick Chips */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Pilihan Cepat (Klik untuk Mengisi Otomatis)
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { code: "BPH", name: "Persediaan Barang Pakai Habis" },
              { code: "ATK", name: "Alat Tulis Kantor (ATK)" },
              { code: "ALE", name: "Komponen Alat Listrik dan Elektronik" },
              { code: "BPK", name: "Bahan dan Perlengkapan Kantor" },
              { code: "KBR", name: "Perlengkapan Kebersihan" },
            ].map((preset) => {
              const isSelected =
                categoryForm.name.trim().toLowerCase() ===
                  preset.name.toLowerCase() &&
                categoryForm.code.trim().toUpperCase() === preset.code;
              return (
                <button
                  key={preset.code}
                  type="button"
                  onClick={() =>
                    setCategoryForm({ name: preset.name, code: preset.code })
                  }
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    isSelected
                      ? "border-[#047857] bg-emerald-50 text-[#047857]"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {preset.code} • {preset.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm">
          <div className="sm:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nama Jenis / Kategori Barang *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              placeholder="Contoh: Persediaan Barang Pakai Habis"
              value={categoryForm.name}
              onChange={(e) =>
                setCategoryForm({ ...categoryForm, name: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Kode Singkat *
            </label>
            <input
              type="text"
              required
              maxLength={20}
              placeholder="BPH"
              value={categoryForm.code}
              onChange={(e) =>
                setCategoryForm({
                  ...categoryForm,
                  code: e.target.value.toUpperCase(),
                })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono font-bold uppercase text-slate-900 focus:border-[#047857] focus:outline-none"
            />
          </div>
        </div>

        {/* Live Preview */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 space-y-1">
          <div>
            <span className="font-bold text-slate-700">Subjudul Buku Resmi: </span>
            <span className="font-mono font-bold text-slate-900">
              {(categoryForm.name.trim() || "PERSEDIAAN BARANG").toUpperCase()}{" "}
              SEMESTER {report.semester === 2 ? "II" : "I"} TAHUN{" "}
              {report.budgetYear}
            </span>
          </div>
          <div>
            <span className="font-bold text-slate-700">Nama File Excel: </span>
            <span className="font-mono text-slate-800">
              BUKU_TERIMA_DAN_KELUAR_
              {categoryForm.code
                .trim()
                .replace(/[^A-Za-z0-9_-]+/g, "_")
                .toUpperCase() || "BMD"}
              _SMT_{report.semester === 2 ? "II" : "I"}_{report.budgetYear}.xlsx
            </span>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-[#047857] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
          >
            {isPending ? "Menyimpan..." : "Simpan Identitas Jenis Persediaan"}
          </button>
        </div>
      </form>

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
