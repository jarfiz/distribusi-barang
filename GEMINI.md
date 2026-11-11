# 📦 SI-BMD ALE: Sistem Informasi Penatausahaan Persediaan Komponen Alat Listrik & Elektronik

> **Target Instansi**: Badan Riset dan Inovasi Daerah (BRIDA) Provinsi Sumatera Selatan  
> **Kategori Aset**: Barang Milik Daerah (BMD) — Persediaan Barang Habis Pakai (Komponen ALE)  
> **Tujuan Utama**: Menggantikan rekapitulasi manual workbook Excel (`1. BUKU TERIMA DAN KELUAR ALE SMT I.xls`) menjadi sistem **"2 Input Transaksi, 6 Laporan & Export Otomatis"**.

---

## 🎯 Background & The Core Automation Problem

Saat ini, staf pengurus barang mencatat mutasi barang pada satu file workbook Excel (`1. BUKU TERIMA DAN KELUAR ALE SMT I.xls`) yang terdiri dari 6–7 sheet laporan:
1. `Terima` (Buku Penerimaan Barang dari Penyedia/Rekanan)
2. `Pembagian Brg TW 1` (Rekapitulasi Penyaluran per Triwulan/Semester ke Unit BRIDA Provinsi Sumsel, UPTB SSTP Sumsel, UPTB KRS Sumsel)
3. `Pengeluaran 1` & `Pengeluaran 3` (Buku Pengeluaran Barang ke masing-masing Unit/Bidang Kerja)
4. `Kartu Brg` (Kartu Kendali Fisik Stok per Item)
5. `Kartu Sedia Brg` (Kartu Kendali Nilai Rupiah & Stok per Item)
6. `Bk Brg Pk Hbs` (Buku Barang Pakai Habis — Gabungan Penerimaan & Pengeluaran)

### Masalah:
Staf harus mengetik ulang nama barang, kuantitas, harga, dan nomor surat ke dalam 6 sheet berbeda setiap kali ada barang masuk atau keluar. Hal ini rawan salah hitung, rawan selisih sisa stok fisik vs rupiah, dan memakan waktu berjam-jam.

### Solusi Otomatisasi:
Staf **HANYA** perlu menginput pada **2 Pintu Transaksi**:
1. **Form Transaksi Masuk**: Nomor Faktur, Tanggal, Rekanan, BAST, Surat Pesanan (SP), daftar barang, kuantitas, harga satuan.
2. **Form Transaksi Keluar**: Tanggal, Nomor SPPB, Unit Penerima (BRIDA / UPTB SSTP / UPTB KRS), Tanggal Penyerahan, daftar barang, kuantitas keluar.

**Seluruh 6 laporan kedinasan, kartu barang, kartu persediaan, serta rekapitulasi penyaluran triwulan dihitung dan disusun secara otomatis oleh sistem secara real-time, lengkap dengan fitur Ekspor Excel (`.xlsx`) yang formatnya 100% identik dengan buku kedinasan BRIDA Provinsi Sumatera Selatan.**

---

## 🛠️ Tech Stack & Requirements (CORE)

- **Framework**: [Next.js](https://nextjs.org/) 16 (App Router, TypeScript, Cache Components)
- **Package Manager**: `pnpm`
- **Database & ORM**: **PostgreSQL** (Neon PostgreSQL via `.env` `DATABASE_URL`, dengan fallback lokal PGlite untuk development) + **Drizzle ORM** (`drizzle-orm`, `drizzle-kit`, `postgres`)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) v4
- **Icons**: [Lucide React](https://lucide.dev/)
- **Form & Validation**: React Hook Form + Zod
- **Excel Engine**: [ExcelJS](https://github.com/exceljs/exceljs) (Generate multi-sheet workbook dengan border, font, header bertingkat, dan cell merge persis format kedinasan)
- **Toast Notifications**: Sonner
- **Version Control**: Git dengan **Conventional Commits** (`feat:`, `fix:`, `docs:`, `chore:`, dll.) pada setiap perubahan.

---

## 🗄️ Database Schema Design (Drizzle ORM + PostgreSQL)

```typescript
// db/schema.ts (Drizzle ORM pg-core)
import { pgTable, text, integer, doublePrecision, timestamp } from "drizzle-orm/pg-core";

export const categories = pgTable("categories", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(), // e.g. "ALE"
  name: text("name").notNull(),          // "Komponen Alat Listrik dan Elektronik"
});

export const items = pgTable("items", {
  id: text("id").primaryKey(),
  categoryId: text("category_id").notNull().references(() => categories.id),
  name: text("name").notNull(),          // e.g. "Box Panel 40 x 60"
  specification: text("specification"),  // Merk / Ukuran: e.g. "Fort", "Schneider", "Supreme"
  manufactureYear: integer("manufacture_year").default(2026).notNull(),
  unit: text("unit").notNull(),          // Satuan: "Buah", "Meter", "Set", "Btg", "Bks", "Kotak"
  defaultPrice: doublePrecision("default_price").default(0).notNull(),
  minimumStock: integer("minimum_stock").default(2).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const vendors = pgTable("vendors", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),          // e.g. "CV. Sativa Jaya"
  address: text("address"),
  phone: text("phone"),
});

export const workUnits = pgTable("work_units", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),          // "BRIDA Provinsi Sumsel", "UPTB SSTP Sumsel", "UPTB KRS Sumsel"
  fullName: text("full_name").notNull(), // Nama lengkap di Buku Pengeluaran
  alias: text("alias").notNull().unique(), // "BRIDA", "SSTP", "KRS"
});

export const incomingReceipts = pgTable("incoming_receipts", {
  id: text("id").primaryKey(),
  receiptDate: timestamp("receipt_date").notNull(),
  vendorId: text("vendor_id").notNull().references(() => vendors.id),
  invoiceNo: text("invoice_no").notNull(),       // e.g. "08/SJ/III/2026"
  invoiceDate: timestamp("invoice_date").notNull(),
  bastNo: text("bast_no").notNull(),             // e.g. "61/BA/STP/BRIDA/2026"
  bastDate: timestamp("bast_date").notNull(),
  orderNo: text("order_no"),                     // e.g. "59/PES/BRIDA/2026"
  orderDate: timestamp("order_date"),
  semester: integer("semester").default(1).notNull(),
  budgetYear: integer("budget_year").default(2026).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const incomingItems = pgTable("incoming_items", {
  id: text("id").primaryKey(),
  receiptId: text("receipt_id").notNull().references(() => incomingReceipts.id, { onDelete: "cascade" }),
  itemId: text("item_id").notNull().references(() => items.id),
  quantity: integer("quantity").notNull(),
  unitPrice: doublePrecision("unit_price").notNull(),
  totalPrice: doublePrecision("total_price").notNull(),
});

export const outgoingShipments = pgTable("outgoing_shipments", {
  id: text("id").primaryKey(),
  shipmentDate: timestamp("shipment_date").notNull(),
  sppbNo: text("sppb_no").notNull(),             // e.g. "000.2.3.1/01/SPPB/BRIDA.I.3/2026"
  sppbDate: timestamp("sppb_date").notNull(),
  workUnitId: text("work_unit_id").notNull().references(() => workUnits.id),
  deliveryDate: timestamp("delivery_date").notNull(),
  quarter: integer("quarter").default(1).notNull(),
  semester: integer("semester").default(1).notNull(),
  budgetYear: integer("budget_year").default(2026).notNull(),
  recipientName: text("recipient_name"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const outgoingItems = pgTable("outgoing_items", {
  id: text("id").primaryKey(),
  shipmentId: text("shipment_id").notNull().references(() => outgoingShipments.id, { onDelete: "cascade" }),
  itemId: text("item_id").notNull().references(() => items.id),
  quantity: integer("quantity").notNull(),
  unitPrice: doublePrecision("unit_price").notNull(),
  totalPrice: doublePrecision("total_price").notNull(),
});
```

---

## 🗃️ Initial Seed Data (100% Sesuai `1. BUKU TERIMA DAN KELUAR ALE SMT I.xls`)

### Unit Kerja Penerima:
1. **BRIDA Provinsi Sumsel** (`BRIDA`) — Total Penyaluran Awal: **Rp 6.776.000**
2. **UPTB SSTP Sumsel** (`SSTP` - *UPTB Sriwijaya Science Techno Park Sumsel*) — Total Penyaluran Awal: **Rp 290.000**
3. **UPTB KRS Sumsel** (`KRS` - *UPTB Kebun Raya Sriwijaya Sumsel*) — Total Penyaluran Awal: **Rp 450.000**

### Rekanan / Vendor & Dokumen Penerimaan:
- **Penyedia**: `CV. Sativa Jaya` (Palembang)
- **Tanggal Terima**: `12-03-2026`
- **No. & Tgl Faktur**: `08/SJ/III/2026` (`12-03-2026`)
- **No. & Tgl BAST**: `61/BA/STP/BRIDA/2026` (`12-03-2026`)
- **No. & Tgl Surat Pesanan (SP)**: `59/PES/BRIDA/2026` (`10-03-2026`)

### 18 Daftar Barang Riil Komponen ALE (Total Rp 7.516.000):

| No | Nama Barang | Merek / Ukuran | Satuan | Masuk | Harga Satuan (Rp) | Jumlah Harga (Rp) | Distribusi (BRIDA / SSTP / KRS) |
|---:|---|---|---|---:|---:|---:|---|
| 1 | Box Panel 40 x 60 | Fort | Buah | 1 | 587.500 | 587.500 | 1 / 0 / 0 |
| 2 | Pilot Lamp | Fort | Buah | 3 | 12.000 | 36.000 | 3 / 0 / 0 |
| 3 | MCB 32 ABP | Schneider | Buah | 3 | 530.000 | 1.590.000 | 3 / 0 / 0 |
| 4 | MCCB 40 ABP | Schneider | Buah | 1 | 705.000 | 705.000 | 1 / 0 / 0 |
| 5 | Pase (1 Phass) | Supreme | Meter | 3 | 25.000 | 75.000 | 3 / 0 / 0 |
| 6 | MCCB 20 A 1P | Schneider | Buah | 1 | 105.000 | 105.000 | 1 / 0 / 0 |
| 7 | Kaki Arde steker 2 kaki | Broco | Set | 1 | 120.000 | 120.000 | 1 / 0 / 0 |
| 8 | NYAF 1,5 mm | Supreme | Meter | 10 | 7.000 | 70.000 | 10 / 0 / 0 |
| 9 | NYAF 6 mm | Supreme | Meter | 5 | 30.000 | 150.000 | 5 / 0 / 0 |
| 10 | Rel MCB rel aluminium / besi | Kostum | Btg | 1 | 30.000 | 30.000 | 1 / 0 / 0 |
| 11 | Sekur 1,5 mm | Mollar | Bks | 1 | 60.000 | 60.000 | 1 / 0 / 0 |
| 12 | Sekur 6 mm | Mollar | Bks | 25 | 2.500 | 62.500 | 25 / 0 / 0 |
| 13 | Tap 2 baut | Mollar | Buah | 18 | 25.000 | 450.000 | 18 / 0 / 0 |
| 14 | Sekur 35 mm A/CU | Mollar | Buah | 16 | 55.000 | 880.000 | 16 / 0 / 0 |
| 15 | Bola Lampu LED 12 watt | Ecova | Buah | 25 | 25.000 | 625.000 | 13 / 5 / 7 |
| 16 | Bola Lampu LED 36 watt | Ecova | Buah | 20 | 55.000 | 1.100.000 | 12 / 3 / 5 |
| 17 | Baterai Akaline AAA | Alkaline ABC | Kotak | 1 | 380.000 | 380.000 | 1 / 0 / 0 |
| 18 | Baterai Akaline AA | Alkaline ABC | Kotak | 1 | 490.000 | 490.000 | 1 / 0 / 0 |

---

## 📋 Fitur Utama & Kebutuhan Antarmuka (UI/UX)

1. **Dashboard Utama (`/`)**:
   - Metrik real-time (Total Penerimaan, Total Penyaluran, Sisa Stok Fisik, Nilai Persediaan Aktif).
   - Ringkasan alokasi nilai penyaluran per Unit Kerja (`BRIDA Provinsi Sumsel`, `UPTB SSTP Sumsel`, `UPTB KRS Sumsel`).
   - Peringatan stok rendah ($\le 2$ satuan) & tombol tambah stok / transaksi cepat.
   - Filter global Semester & Tahun Anggaran.
2. **Form Transaksi Masuk (`/transaksi/masuk`)**:
   - Input Faktur, BAST, Surat Pesanan (SP), Rekanan (pilih atau tambah vendor baru).
   - Dynamic rows barang masuk (pilih master barang atau tambah barang baru langsung di tabel).
3. **Form Transaksi Keluar (`/transaksi/keluar`)**:
   - Input SPPB, Tanggal Keluar, Tanggal Penyerahan, dan Unit Kerja Penerima.
   - Proteksi stok ketat: menampilkan stok tersedia saat ini dan memblokir pengeluaran melebihi sisa stok.
4. **Halaman Laporan Kedinasan (`/laporan`)**:
   - 6 Tab interaktif sesuai buku kedinasan (`Buku Penerimaan`, `Buku Pengeluaran`, `Penyaluran Triwulan`, `Kartu Barang`, `Kartu Persediaan`, `Buku Barang Pakai Habis`).
5. **Ekspor Excel 1-Klik (`/api/export/excel`)**:
   - Menghasilkan file `.xlsx` 6 sheet sekaligus menggunakan `exceljs` dengan kop dinas, merge header bertingkat, border tabel tipis, dan format mata uang Rupiah.
