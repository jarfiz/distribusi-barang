import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { Navbar } from "@/components/navbar";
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
    "Buku Terima & Keluar Barang ALE | BRIDA Provinsi Sumatera Selatan",
  description:
    "Aplikasi Buku Penerimaan dan Pengeluaran Komponen Alat Listrik dan Elektronik BRIDA Provinsi Sumatera Selatan",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-100 text-slate-900">
        <Navbar />
        <main className="flex-1 mx-auto w-full max-w-[1920px] px-4 sm:px-8 lg:px-12 2xl:px-16 py-6 sm:py-8">
          {children}
        </main>
        <footer className="no-print border-t border-slate-300 bg-white py-5 text-center text-sm text-slate-600">
          <div className="mx-auto max-w-[1920px] px-4 sm:px-8 lg:px-12 2xl:px-16 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span className="font-semibold">
              BRIDA Provinsi Sumatera Selatan — Buku Persediaan Komponen Alat
              Listrik & Elektronik (ALE)
            </span>
            <span>
              Ubah data di Tabel Utama → 6 Sheet Laporan & File Excel Otomatis
              Terisi
            </span>
          </div>
        </footer>
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
