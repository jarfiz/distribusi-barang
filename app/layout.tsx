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
    "SI-BMD | Sistem Pencatatan & Distribusi Persediaan — BRIDA Provinsi Sumatera Selatan",
  description:
    "Sistem Informasi Buku Penerimaan, Pengeluaran, dan Distribusi Persediaan Barang BRIDA Provinsi Sumatera Selatan",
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
      <body className="min-h-full bg-[#F4F6F8] text-slate-900">
        <Navbar>{children}</Navbar>
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
