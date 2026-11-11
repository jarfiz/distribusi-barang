import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { Navbar } from "@/components/navbar";
import { isUsingNeonOrExternalPostgres } from "@/db";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title:
    "SI-BMD ALE | Penatausahaan Persediaan Komponen Alat Listrik & Elektronik - BRIDA Sumsel",
  description:
    "Sistem Informasi Penatausahaan Persediaan Barang Milik Daerah (Komponen ALE) Badan Riset dan Inovasi Daerah Provinsi Sumatera Selatan",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isNeon = isUsingNeonOrExternalPostgres();

  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <Navbar isNeonConnected={isNeon} />
        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
        <footer className="no-print border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
          <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>
              © 2026 Badan Riset dan Inovasi Daerah (BRIDA) Provinsi Sumatera
              Selatan — SI-BMD Komponen ALE
            </span>
            <span>
              2 Pintu Input Transaksi • 6 Buku Laporan Kedinasan Otomatis •
              Ekspor Excel (.xlsx)
            </span>
          </div>
        </footer>
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
