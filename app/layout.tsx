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
      <body className="min-h-full bg-slate-100 text-slate-900">
        <Navbar>{children}</Navbar>
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
