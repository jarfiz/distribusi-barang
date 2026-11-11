# 📦 SI-BMD ALE: Sistem Informasi Penatausahaan Persediaan Komponen Alat Listrik & Elektronik

> **Target Instansi**: Badan Riset dan Inovasi Daerah (BRIDA) Provinsi Sumatera Selatan  
> **Kategori Aset**: Barang Milik Daerah (BMD) — Persediaan Barang Habis Pakai (Komponen ALE)  
> **Tujuan Utama**: Menggantikan rekapitulasi manual 7 sheet Excel menjadi sistem **"2 Input Transaksi, 6 Laporan & Export Otomatis"**.

---

## 🎯 Background & The Core Automation Problem

Saat ini, staf pengurus barang mencatat mutasi barang pada satu file workbook Excel yang terdiri dari 7 sheet:
1. `Terima` (Buku Penerimaan Barang dari Penyedia/Rekanan)
2. `Pengeluaran 1` (Buku Pengeluaran Barang ke Unit/Bidang Kerja)
3. `Pembagian Brg TW 1` (Rekapitulasi Penyaluran per Triwulan ke Unit BRIDA, UPTB SSTP, UPTB KRS)
4. `Kartu Brg` (Kartu Kendali Fisik Stok per Item)
5. `Kartu Sedia Brg` (Kartu Kendali Nilai Rupiah & Stok per Item)
6. `Bk Brg Pk Hbs` (Buku Barang Pakai Habis)
7. `Rekap Sisa` (Perhitungan Stok Akhir & Nilai Aset Tersisa)

### Masalah:
Staf harus mengetik ulang nama barang, kuantitas, harga, dan nomor surat ke dalam 5–6 sheet berbeda setiap kali ada barang masuk atau keluar. Hal ini rawan salah hitung, rawan selisih sisa stok fisik vs rupiah, dan memakan waktu berjam-jam.

### Solusi Otomatisasi:
Staf **HANYA** perlu menginput pada **2 Pintu Transaksi**:
1. **Form Transaksi Masuk**: Nomor Faktur, Tanggal, Rekanan, BAST, daftar barang, kuantitas, harga satuan.
2. **Form Transaksi Keluar**: Tanggal, Nomor SPPB, Unit Penerima (BRIDA / UPTB SSTP / UPTB KRS), daftar barang, kuantitas keluar.

**Seluruh 6 laporan lainnya, kartu barang, kartu persediaan, serta rekapitulasi triwulan dihitung dan disusun secara otomatis oleh sistem secara real-time, lengkap dengan fitur Ekspor Excel yang formatnya 100% identik dengan format buku kedinasan.**

---

## 🛠️ Tech Stack & Requirements

- **Framework**: [Next.js](https://nextjs.org/) 15/16 (App Router, TypeScript)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) v4 + [shadcn/ui](https://ui.shadcn.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Database & ORM**: SQLite (via `better-sqlite3` atau Prisma / Drizzle) — ringan, mandiri, tanpa konfigurasi cloud rumit, mudah dijalankan lokal saat magang.
- **Form & Validation**: React Hook Form + Zod
- **Excel Engine**: [ExcelJS](https://github.com/exceljs/exceljs) (Wajib untuk generate multi-sheet workbook dengan border, font, header bertingkat, dan cell merge persis format kedinasan).
- **Toast Notifications**: Sonner

---

## 🗄️ Database Schema Design

```prisma
// Contoh schema Prisma / relational SQLite

model Category {
  id          String   @id @default(cuid())
  code        String   @unique // e.g. "ALE"
  name        String   // "Komponen Alat Listrik dan Elektronik"
  items       Item[]
}

model Item {
  id              String          @id @default(cuid())
  categoryId      String
  category        Category        @relation(fields: [categoryId], references: [id])
  name            String          // e.g. "Box Panel 40 x 60", "Kabel NYM 3 x 4"
  specification   String?         // Merk / Spesifikasi: e.g. "Fort", "Supreme"
  unit            String          // Satuan: "Buah", "Meter", "Rol", "Btg", "Set"
  minimumStock    Int             @default(0)
  
  incomingItems   IncomingItem[]
  outgoingItems   OutgoingItem[]
  
  createdAt       DateTime        @default(now())
  updatedAt       DateTime        @updatedAt
}

model Vendor {
  id              String          @id @default(cuid())
  name            String          // e.g. "CV. Sativa Jaya"
  address         String?
  phone           String?
  incomingReceipts IncomingReceipt[]
}

model WorkUnit {
  id              String          @id @default(cuid())
  name            String          // e.g. "BRIDA Provinsi Sumsel", "UPTB SSTP", "UPTB KRS"
  alias           String          // "BRIDA", "SSTP", "KRS"
  outgoingShipments OutgoingShipment[]
}

model IncomingReceipt {
  id              String          @id @default(cuid())
  receiptDate     DateTime        // Tanggal Penerimaan
  vendorId        String
  vendor          Vendor          @relation(fields: [vendorId], references: [id])
  invoiceNo       String          // Nomor Faktur
  invoiceDate     DateTime        // Tanggal Faktur
  bastNo          String          // Nomor BAST Penerimaan
  bastDate        DateTime        // Tanggal BAST
  orderNo         String?         // Nomor SP / Surat Pesanan
  orderDate       DateTime?       // Tanggal SP
  semester        Int             @default(1) // 1 atau 2
  budgetYear      Int             @default(2026) // Tahun Anggaran
  notes           String?
  items           IncomingItem[]
  
  createdAt       DateTime        @default(now())
}

model IncomingItem {
  id              String          @id @default(cuid())
  receiptId       String
  receipt         IncomingReceipt @relation(fields: [receiptId], references: [id], onDelete: Cascade)
  itemId          String
  item            Item            @relation(fields: [itemId], references: [id])
  quantity        Int
  unitPrice       Float           // Harga Satuan (Rp)
  totalPrice      Float           // quantity * unitPrice
}

model OutgoingShipment {
  id              String          @id @default(cuid())
  shipmentDate    DateTime        // Tanggal Pengeluaran
  sppbNo          String          // Nomor Surat Perintah Penyaluran Barang (SPPB)
  sppbDate        DateTime
  workUnitId      String
  workUnit        WorkUnit        @relation(fields: [workUnitId], references: [id])
  deliveryDate    DateTime        // Tanggal Penyerahan
  quarter         Int             @default(1) // Triwulan (1, 2, 3, 4)
  semester        Int             @default(1)
  budgetYear      Int             @default(2026)
  recipientName   String?         // Nama Penerima
  notes           String?
  items           OutgoingItem[]
  
  createdAt       DateTime        @default(now())
}

model OutgoingItem {
  id              String          @id @default(cuid())
  shipmentId      String
  shipment        OutgoingShipment @relation(fields: [shipmentId], references: [id], onDelete: Cascade)
  itemId          String
  item            Item            @relation(fields: [itemId], references: [id])
  quantity        Int
  unitPrice       Float           // Mengacu pada harga beli transaksi masuk
  totalPrice      Float           // quantity * unitPrice
}
```

---

## 📋 Fitur Utama & Kebutuhan Antarmuka (UI/UX)

### 1. Dashboard Utama (Ringkasan Real-Time)
- **Kartu Metrik**:
  - Total Item Masuk (Kuantitas & Total Nilai Belanja Rp)
  - Total Item Tersalurkan (Kuantitas & Total Nilai Penyaluran Rp)
  - Total Sisa Stok Tersedia (Fisik)
  - Total Nilai Aset Persediaan Aktif (Rp)
- **Peringatan Stok Rendah (Stock Alert)**: Daftar item dengan sisa stok $\le 2$ satuan.
- **Filter Global**: Semester (Semester I / Semester II) dan Tahun Anggaran (e.g. 2026).

### 2. Modul Transaksi (Dua Pintu Input)
- **Form Barang Masuk (`/transaksi/masuk`)**:
  - Input Header: Tanggal Terima, Vendor (autocomplete / tambah cepat), No. Faktur & Tgl, No. BAST & Tgl.
  - Dynamic Table Rows: Tambah barang, pilih item dari master barang (atau ketik item baru jika belum ada), masukkan Qty dan Harga Satuan.
  - Subtotal & Total langsung dihitung otomatis di layar.
- **Form Barang Keluar (`/transaksi/keluar`)**:
  - Input Header: Tanggal Keluar, No. SPPB & Tgl, Unit Penerima (BRIDA, UPTB SSTP, UPTB KRS), Tanggal Penyerahan.
  - Dynamic Table Rows: Pilih barang. **Validasi Kritis**: Sistem harus menampilkan sisa stok saat ini dan memblokir input jika `Qty Keluar > Sisa Stok`.
  - Harga satuan otomatis ditarik dari harga persediaan barang terkait.

### 3. Modul Laporan Otomatis (Mirroring Buku Kedinasan Excel)
Tersedia tab untuk masing-masing laporan dengan preview tabel lengkap kop dinas dan format kolom dinas:
1. **Buku Penerimaan**: Kolom No, Tgl, Dari/Vendor, Dokumen Faktur (No/Tgl), Nama Barang, Qty, Satuan, Harga, Total Nilai, BAST (No/Tgl), Keterangan.
2. **Buku Pengeluaran**: Kolom No, Tgl, No SPPB, Nama Barang, Qty, Satuan, Harga, Total Nilai, Diberikan Kepada (Unit Kerja), Tgl Penyerahan.
3. **Buku Pembagian Barang (Penyaluran Triwulan)**:
   - Kolom Diterima (Qty, Harga, Total).
   - Kolom Penyaluran dibagi per unit: `BRIDA Prov. Sumsel`, `UPTB SSTP`, `UPTB KRS`.
   - Kolom Sisa (Sisa Qty & Sisa Nilai Rp).
4. **Kartu Barang (Mutasi Fisik)**:
   - Dropdown untuk memilih nama barang.
   - Tabel riwayat: Tanggal, Dokumen, Uraian (Penerimaan / Pengeluaran), Masuk, Keluar, Sisa Fisik.
5. **Kartu Persediaan Barang (Mutasi Nilai & Rupiah)**:
   - Dropdown nama barang.
   - Kolom mutasi bertingkat: Masuk (Qty, Harga, Total), Keluar (Qty, Harga, Total), Sisa (Qty, Harga, Total).
6. **Buku Barang Pakai Habis**:
   - Format gabungan buku penerimaan dan pengeluaran berdampingan.

### 4. Ekspor Excel 1-Klik (`/api/export-excel`)
- Tombol **"Unduh Laporan Lengkap (.xlsx)"** yang menghasilkan satu file Excel berisi 6 sheet sekaligus (`Terima`, `Pengeluaran`, `Pembagian TW`, `Kartu Barang`, `Kartu Persediaan`, `Bk Pakai Habis`).
- Styling file hasil ekspor harus menggunakan pustaka `exceljs`:
  - Header dinas teks kapital tebal.
  - Header kolom dengan fill warna abu-abu tipis / border tipis (`thin black`).
  - Merge cell pada header bertingkat.
  - Format angka nominal uang berformat mata uang akuntansi (`"Rp "#,##0;("Rp "#,##0);"-"`).

---

## 🗃️ Initial Seed Data (Langsung Diambil dari Dokumen Excel)

Saat database diinisialisasi (`pnpm db:seed`), masukkan data riil ini agar aplikasi langsung memiliki data siap pakai:

### Unit Kerja Penerima:
1. BRIDA Provinsi Sumatera Selatan
2. UPTB SSTP (Sumsel Science Techno Park)
3. UPTB KRS (Kawasan Riset Strategis / Kebun Raya Sriwijaya)

### Rekanan / Vendor:
1. **CV. Sativa Jaya** (Palembang)

### Daftar Barang Awal (Komponen Alat Listrik dan Elektronik):
1. **Box Panel 40 x 60** | Merk: Fort | Satuan: Buah | Harga Beli: Rp 497.000
2. **Baut Dynabolt 10 x 77** | Satuan: Buah | Harga Beli: Rp 3.000
3. **Kabel NYM 3 x 4** | Merk: Supreme | Satuan: Meter | Harga Beli: Rp 32.500
4. **Kabel NYY 4 x 6** | Merk: Supreme | Satuan: Meter | Harga Beli: Rp 78.000
5. **MCB 1P 10A** | Merk: Schneider | Satuan: Buah | Harga Beli: Rp 85.000
6. **MCB 1P 16A** | Merk: Schneider | Satuan: Buah | Harga Beli: Rp 85.000
7. **MCB 1P 20A** | Merk: Schneider | Satuan: Buah | Harga Beli: Rp 95.000
8. **MCB 3P 32A** | Merk: Schneider | Satuan: Buah | Harga Beli: Rp 265.000
9. **Lampu LED Bulbs 14 Watt** | Merk: Philips | Satuan: Buah | Harga Beli: Rp 48.000
10. **Lampu LED Bulbs 19 Watt** | Merk: Philips | Satuan: Buah | Harga Beli: Rp 65.000
11. **Pipa Conduit 20mm** | Satuan: Btg | Harga Beli: Rp 18.000
12. **Isolasi Listrik** | Merk: Unibel | Satuan: Rol | Harga Beli: Rp 12.000
13. **Stop Kontak 2 Lubang Outbow** | Merk: Broco | Satuan: Buah | Harga Beli: Rp 32.000

---

## 🚀 Execution Steps for the Agent (Prompt Roadmap)

### Tahap 1: Setup Proyek & Database
- Inisialisasi Next.js 15 (App Router, Tailwind CSS, Lucide React, Shadcn).
- Konfigurasi ORM SQLite (Prisma / Drizzle) dengan schema di atas.
- Buat file `seed.ts` berisi data master unit, vendor, dan 13 item barang riil dari Excel di atas.
- Jalankan migrasi dan seeding database.

### Tahap 2: Backend Logic & Stock Calculation Engine
- Buat fungsi query terpusat (Server Action / Services) untuk kalkulasi stok:
  - `getItemStockSummary(itemId, semester, year)`: Menghitung total masuk, total keluar, dan sisa stok fisik.
  - `getQuarterlyDistribution(quarter, year)`: Menghitung rekapitulasi penyaluran ke 3 unit kerja (BRIDA, SSTP, KRS) dan sisa barangnya.
  - `getItemCardHistory(itemId)`: Menghitung mutasi baris demi baris secara kronologis.

### Tahap 3: Form Transaksi Masuk & Keluar
- Bangun halaman `/transaksi/masuk` dengan validasi Zod dan dynamic rows (tambah/hapus baris barang).
- Bangun halaman `/transaksi/keluar` dengan proteksi kuantitas (tidak boleh input melebihi sisa stok).
- Tambahkan notifikasi toast menggunakan `sonner` ketika data berhasil disimpan.

### Tahap 4: Halaman Laporan & Spreadsheet View
- Bangun halaman `/laporan` dengan tab navigation:
  - Tab 1: Penerimaan Barang
  - Tab 2: Pengeluaran Barang
  - Tab 3: Penyaluran Triwulan (BRIDA, SSTP, KRS)
  - Tab 4: Kartu Barang (dengan selector item)
  - Tab 5: Kartu Persediaan (dengan selector item & kolom rupiah bertingkat)
  - Tab 6: Buku Barang Pakai Habis
- Terapkan styling tabel spreadsheet dinas (font rapi, sticky header, border tabel yang jelas, baris selang-seling).

### Tahap 5: Multi-Sheet Excel Exporter Engine
- Buat Route Handler `/api/export/excel`:
  - Menggunakan library `exceljs`.
  - Format header dinas:
    * Pemerintah Provinsi Sumatera Selatan
    * Badan Riset dan Inovasi Daerah (BRIDA)
    * Buku Penerimaan / Pengeluaran / Penyaluran Komponen ALE
  - Buat 6 sheet dalam 1 workbook file: `Terima`, `Pengeluaran`, `Penyaluran TW`, `Kartu Barang`, `Kartu Persediaan`, `Barang Pakai Habis`.
  - Auto-fit width kolom dan formatting currency `Rp #,##0`.

### Tahap 6: Verification & Testing
- Lakukan pengetesan input transaksi barang masuk untuk 1 faktur CV. Sativa Jaya.
- Lakukan pengetesan transaksi pengeluaran ke UPTB SSTP dan BRIDA.
- Verifikasi apakah sisa stok di Dashboard, Kartu Barang, dan Buku Pakai Habis sinkron 100%.
- Coba unduh file Excel hasil export dan pastikan dapat dibuka sempurna tanpa file corrupt.