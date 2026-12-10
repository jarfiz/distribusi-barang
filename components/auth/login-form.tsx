"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  Lock,
  Mail,
  Eye,
  EyeOff,
  LogIn,
} from "lucide-react";
import { toast } from "sonner";
import { signIn } from "@/lib/auth-client";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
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
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memproses autentikasi."
      );
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl py-6 sm:py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm space-y-6">
        {/* Header Instansi */}
        <div className="flex flex-col items-center text-center space-y-2 border-b border-slate-200 pb-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0B2545] text-amber-400 shadow-xs">
            <FileSpreadsheet className="h-9 w-9" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B2545]">
            LOGIN SI-BMD ALE
          </h1>
          <p className="text-sm sm:text-base font-medium text-slate-600">
            Sistem Informasi Buku Terima & Keluar Komponen Alat Listrik dan
            Elektronik — BRIDA Provinsi Sumatera Selatan
          </p>
        </div>

        {/* Form Login */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm sm:text-base font-extrabold text-slate-800 mb-1.5">
              Alamat Email:
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="Masukkan alamat email"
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
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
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
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#047857] px-6 py-4 text-base sm:text-lg font-extrabold text-white shadow-sm hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-60"
          >
            <LogIn className="h-5 w-5" />
            {isLoading
              ? "Sedang Memeriksa Akun..."
              : "MASUK KE PORTAL SI-BMD ALE"}
          </button>
        </form>
      </div>
    </div>
  );
}
