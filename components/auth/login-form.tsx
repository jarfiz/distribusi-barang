"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  KeyRound,
} from "lucide-react";
import { toast } from "sonner";
import { signIn, signUp } from "@/lib/auth-client";

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("pengurusbarang@brida.sumselprov.go.id");
  const [password, setPassword] = useState("brida2026");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (mode === "login") {
        const res = await signIn.email({
          email: email.trim(),
          password,
        });
        if (res.error) {
          toast.error(
            res.error.message || "Email atau Kata Sandi tidak sesuai."
          );
          setIsLoading(false);
          return;
        }
        toast.success("Berhasil masuk! Selamat bekerja di SI-BMD ALE.");
        router.push("/");
        router.refresh();
      } else {
        if (!name.trim()) {
          toast.error("Nama lengkap wajib diisi.");
          setIsLoading(false);
          return;
        }
        const res = await signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        if (res.error) {
          toast.error(
            res.error.message || "Gagal mendaftarkan akun baru."
          );
          setIsLoading(false);
          return;
        }
        toast.success(
          `Akun "${name.trim()}" berhasil dibuat dan langsung masuk!`
        );
        router.push("/");
        router.refresh();
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memproses autentikasi."
      );
      setIsLoading(false);
    }
  };

  const fillDefaultCredentials = () => {
    setMode("login");
    setEmail("pengurusbarang@brida.sumselprov.go.id");
    setPassword("brida2026");
    toast.info("Akun Pengurus Barang BRIDA telah diisi otomatis.");
  };

  return (
    <div className="mx-auto max-w-xl py-6 sm:py-12">
      <div className="rounded-3xl border-2 border-slate-300 bg-white p-6 sm:p-10 shadow-md space-y-6">
        {/* Header Instansi */}
        <div className="flex flex-col items-center text-center space-y-2 border-b-2 border-slate-200 pb-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-800 text-white shadow-sm">
            <FileSpreadsheet className="h-9 w-9" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            LOGIN SI-BMD ALE
          </h1>
          <p className="text-sm sm:text-base font-semibold text-slate-600">
            Sistem Informasi Buku Terima & Keluar Komponen Alat Listrik dan
            Elektronik — BRIDA Provinsi Sumatera Selatan
          </p>
        </div>

        {/* Pilihan Masuk atau Daftar Akun Baru */}
        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-100 p-1.5 border border-slate-300">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm sm:text-base font-extrabold transition-all cursor-pointer ${
              mode === "login"
                ? "bg-emerald-800 text-white shadow-xs"
                : "text-slate-700 hover:bg-slate-200"
            }`}
          >
            <LogIn className="h-4 w-4" />
            Masuk Aplikasi
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setName("");
              setEmail("");
              setPassword("");
            }}
            className={`flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm sm:text-base font-extrabold transition-all cursor-pointer ${
              mode === "register"
                ? "bg-emerald-800 text-white shadow-xs"
                : "text-slate-700 hover:bg-slate-200"
            }`}
          >
            <UserPlus className="h-4 w-4" />
            Daftar Staf Baru
          </button>
        </div>

        {/* Form Login / Register */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {mode === "register" && (
            <div>
              <label className="block text-sm sm:text-base font-extrabold text-slate-800 mb-1.5">
                Nama Lengkap Pengurus / Staf:
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder="Contoh: Bpk. H. Ahmad Fauzi"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white pl-11 pr-4 py-3 text-base font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm sm:text-base font-extrabold text-slate-800 mb-1.5">
              Alamat Email Kedinasan / Staf:
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
              <input
                type="email"
                required
                placeholder="pengurusbarang@brida.sumselprov.go.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-300 bg-white pl-11 pr-4 py-3 text-base font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm sm:text-base font-extrabold text-slate-800 mb-1.5">
              Kata Sandi (Password):
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                placeholder="Minimal 6 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-300 bg-white pl-11 pr-28 py-3 text-base font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-2 inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                {showPassword ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" /> Tutup
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" /> Lihat Sandi
                  </>
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-6 py-4 text-base sm:text-lg font-extrabold text-white shadow-sm hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-60"
          >
            {mode === "login" ? (
              <>
                <LogIn className="h-5 w-5" />
                {isLoading
                  ? "Sedang Memeriksa Akun..."
                  : "MASUK KE BUKU KERJA EXCEL"}
              </>
            ) : (
              <>
                <UserPlus className="h-5 w-5" />
                {isLoading
                  ? "Sedang Mendaftarkan Akun..."
                  : "DAFTAR & MASUK SEKARANG"}
              </>
            )}
          </button>
        </form>

        {/* Kotak Bantuan Akun Resmi Default */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <KeyRound className="h-4 w-4 text-emerald-700" />
              Akun Standar Pengurus Barang BRIDA:
            </div>
            <button
              type="button"
              onClick={fillDefaultCredentials}
              className="rounded-lg border border-emerald-700 bg-white px-3 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-700 hover:text-white transition-colors cursor-pointer"
            >
              Isi Otomatis
            </button>
          </div>
          <div className="text-xs sm:text-sm text-slate-700 space-y-0.5 font-mono">
            <div>
              Email: <strong>pengurusbarang@brida.sumselprov.go.id</strong>
            </div>
            <div>
              Sandi: <strong>brida2026</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

