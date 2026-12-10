import ExcelJS from "exceljs";
import { getServerSession } from "@/lib/auth";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { formatDateId } from "@/lib/utils";

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FF000000" } },
  left: { style: "thin", color: { argb: "FF000000" } },
  bottom: { style: "thin", color: { argb: "FF000000" } },
  right: { style: "thin", color: { argb: "FF000000" } },
};

const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFE2E8F0" },
};

const TOTAL_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFF1F5F9" },
};

const CURRENCY_FMT = '"Rp "#,##0;("Rp "#,##0);"-"';

function styleHeaderRange(
  ws: ExcelJS.Worksheet,
  startRow: number,
  endRow: number,
  maxCol: number
) {
  for (let r = startRow; r <= endRow; r++) {
    const row = ws.getRow(r);
    for (let c = 1; c <= maxCol; c++) {
      const cell = row.getCell(c);
      cell.border = THIN_BORDER;
      cell.fill = HEADER_FILL;
      cell.font = { name: "Arial", size: 9, bold: true };
      cell.alignment = {
        vertical: "middle",
        horizontal: "center",
        wrapText: true,
      };
    }
  }
}

function addKopDinas(
  ws: ExcelJS.Worksheet,
  title: string,
  subtitle: string
): number {
  ws.getCell("A1").value = "OPD";
  ws.getCell("C1").value = ": BRIDA Provinsi Sumatera Selatan";
  ws.getCell("A2").value = "KOTA";
  ws.getCell("C2").value = ": Palembang";
  ws.getCell("A3").value = "PROVINSI";
  ws.getCell("C3").value = ": Sumatera Selatan";

  for (let r = 1; r <= 3; r++) {
    ws.getCell(`A${r}`).font = { name: "Arial", size: 10, bold: true };
    ws.getCell(`C${r}`).font = { name: "Arial", size: 10, bold: true };
  }

  ws.getCell("A5").value = title;
  ws.getCell("A5").font = { name: "Arial", size: 12, bold: true };
  ws.getCell("A6").value = subtitle;
  ws.getCell("A6").font = { name: "Arial", size: 11, bold: true };

  return 8;
}

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session?.user) {
    return new Response("Silakan login terlebih dahulu untuk mengunduh laporan.", {
      status: 401,
    });
  }

  const { searchParams } = new URL(request.url);
  const semester = Number(searchParams.get("semester")) === 2 ? 2 : 1;
  const budgetYear = Number(searchParams.get("year")) || 2026;
  const semesterRoman = semester === 2 ? "II" : "I";

  const report = await getFullInventoryReport(semester, budgetYear);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SI-BMD BRIDA Provinsi Sumatera Selatan";
  workbook.created = new Date();

  const subtitleText = `${report.category.name.toUpperCase()} SEMESTER ${semesterRoman} TAHUN ${budgetYear}`;

  // ============================================================================
  // SHEET 1: Terima (Buku Penerimaan Barang)
  // ============================================================================
  const wsTerima = workbook.addWorksheet("Terima");
  addKopDinas(wsTerima, "BUKU PENERIMAAN BARANG", subtitleText);

  wsTerima.getCell("A8").value = "No";
  wsTerima.getCell("B8").value = "TANGGAL";
  wsTerima.getCell("C8").value = "DARI";
  wsTerima.getCell("D8").value = "DOKUMEN FAKTUR";
  wsTerima.getCell("F8").value = "NAMA BARANG";
  wsTerima.getCell("G8").value = "KUANTITAS";
  wsTerima.getCell("H8").value = "SATUAN UKURAN";
  wsTerima.getCell("I8").value = "HARGA SATUAN (Rp.)";
  wsTerima.getCell("J8").value = "JUMLAH HARGA (Rp.)";
  wsTerima.getCell("K8").value = "BUKTI PENERIMAAN";
  wsTerima.getCell("M8").value = "KET";

  wsTerima.getCell("D9").value = "NOMOR";
  wsTerima.getCell("E9").value = "TANGGAL";
  wsTerima.getCell("K9").value = "BAST PEKERJAAN";
  wsTerima.getCell("K10").value = "TANGGAL";
  wsTerima.getCell("L10").value = "NOMOR";

  wsTerima.mergeCells("A8:A10");
  wsTerima.mergeCells("B8:B10");
  wsTerima.mergeCells("C8:C10");
  wsTerima.mergeCells("D8:E8");
  wsTerima.mergeCells("D9:D10");
  wsTerima.mergeCells("E9:E10");
  wsTerima.mergeCells("F8:F10");
  wsTerima.mergeCells("G8:G10");
  wsTerima.mergeCells("H8:H10");
  wsTerima.mergeCells("I8:I10");
  wsTerima.mergeCells("J8:J10");
  wsTerima.mergeCells("K8:L8");
  wsTerima.mergeCells("K9:L9");
  wsTerima.mergeCells("M8:M10");

  for (let c = 1; c <= 13; c++) {
    wsTerima.getRow(11).getCell(c).value = c;
  }
  styleHeaderRange(wsTerima, 8, 11, 13);

  let rowIdx = 12;
  for (const row of report.incomingRows) {
    const r = wsTerima.getRow(rowIdx++);
    r.values = [
      row.no,
      row.isFirstInReceipt ? formatDateId(row.receiptDate) : "",
      row.isFirstInReceipt ? row.vendorName : "",
      row.isFirstInReceipt ? row.invoiceNo : "",
      row.isFirstInReceipt ? formatDateId(row.invoiceDate) : "",
      row.itemName,
      row.quantity,
      row.unit,
      row.unitPrice,
      row.totalPrice,
      row.isFirstInReceipt ? formatDateId(row.bastDate) : "",
      row.isFirstInReceipt ? row.bastNo : "",
      row.isFirstInReceipt ? row.notes ?? "" : "",
    ];
    for (let c = 1; c <= 13; c++) {
      const cell = r.getCell(c);
      cell.border = THIN_BORDER;
      cell.font = { name: "Arial", size: 9 };
    }
    r.getCell(1).alignment = { horizontal: "center" };
    r.getCell(7).alignment = { horizontal: "center" };
    r.getCell(8).alignment = { horizontal: "center" };
    r.getCell(9).numFmt = CURRENCY_FMT;
    r.getCell(10).numFmt = CURRENCY_FMT;
  }

  const totalRowTerima = wsTerima.getRow(rowIdx);
  totalRowTerima.getCell(6).value = "Jumlah Total";
  totalRowTerima.getCell(7).value = report.metrics.totalIncomingQty;
  totalRowTerima.getCell(10).value = report.metrics.totalIncomingValue;
  for (let c = 1; c <= 13; c++) {
    const cell = totalRowTerima.getCell(c);
    cell.border = THIN_BORDER;
    cell.fill = TOTAL_FILL;
    cell.font = { name: "Arial", size: 9, bold: true };
  }
  totalRowTerima.getCell(7).alignment = { horizontal: "center" };
  totalRowTerima.getCell(10).numFmt = CURRENCY_FMT;

  // ============================================================================
  // SHEET 2: Pembagian Brg TW 1
  // ============================================================================
  const wsPembagian = workbook.addWorksheet("Pembagian Brg TW 1");
  addKopDinas(
    wsPembagian,
    "BUKU PENYALURAN / PEMBAGIAN BARANG PER UNIT KERJA",
    subtitleText
  );

  wsPembagian.getRow(8).values = [
    "No",
    "NAMA BARANG",
    "KUANTITAS",
    "SATUAN UKURAN",
    "BRIDA Provinsi Sumsel",
    "UPTB SSTP Sumsel",
    "UPTB KRS Sumsel",
    "Sisa Stok",
    "HARGA SATUAN (Rp.)",
    "JUMLAH HARGA (Rp.)",
    "TOTAL BRG KELUAR",
    "BRIDA Provinsi Sumsel (Rp.)",
    "UPTB SSTP Sumsel (Rp.)",
    "UPTB KRS Sumsel (Rp.)",
    "SISA NILAI (Rp.)",
  ];
  for (let c = 1; c <= 15; c++) {
    wsPembagian.getRow(9).getCell(c).value = c;
  }
  styleHeaderRange(wsPembagian, 8, 9, 15);

  rowIdx = 10;
  for (const item of report.stockSummaries) {
    const r = wsPembagian.getRow(rowIdx++);
    r.values = [
      item.sortOrder,
      item.name,
      item.incomingQty,
      item.unit,
      item.qtyBrida,
      item.qtySstp,
      item.qtyKrs,
      item.remainingQty,
      item.unitPrice,
      item.incomingValue,
      item.outgoingQty,
      item.valBrida,
      item.valSstp,
      item.valKrs,
      item.remainingValue,
    ];
    for (let c = 1; c <= 15; c++) {
      const cell = r.getCell(c);
      cell.border = THIN_BORDER;
      cell.font = { name: "Arial", size: 9 };
    }
    [1, 3, 4, 5, 6, 7, 8, 11].forEach((c) => {
      r.getCell(c).alignment = { horizontal: "center" };
    });
    [9, 10, 12, 13, 14, 15].forEach((c) => {
      r.getCell(c).numFmt = CURRENCY_FMT;
    });
  }

  const totalPembagian = wsPembagian.getRow(rowIdx);
  totalPembagian.values = [
    "",
    "Jumlah Total",
    report.metrics.totalIncomingQty,
    "",
    report.stockSummaries.reduce((s, i) => s + i.qtyBrida, 0),
    report.stockSummaries.reduce((s, i) => s + i.qtySstp, 0),
    report.stockSummaries.reduce((s, i) => s + i.qtyKrs, 0),
    report.metrics.totalRemainingQty,
    "",
    report.metrics.totalIncomingValue,
    report.metrics.totalOutgoingQty,
    report.metrics.bridaValue,
    report.metrics.sstpValue,
    report.metrics.krsValue,
    report.metrics.totalRemainingValue,
  ];
  for (let c = 1; c <= 15; c++) {
    const cell = totalPembagian.getCell(c);
    cell.border = THIN_BORDER;
    cell.fill = TOTAL_FILL;
    cell.font = { name: "Arial", size: 9, bold: true };
  }
  [10, 12, 13, 14, 15].forEach((c) => {
    totalPembagian.getCell(c).numFmt = CURRENCY_FMT;
  });

  // ============================================================================
  // SHEET 3: Pengeluaran (Buku Pengeluaran Barang)
  // ============================================================================
  const wsPengeluaran = workbook.addWorksheet("Pengeluaran");
  addKopDinas(wsPengeluaran, "BUKU PENGELUARAN BARANG", subtitleText);

  wsPengeluaran.getRow(8).values = [
    "NO",
    "TANGGAL / NO. SPPB",
    "NO URUT",
    "NAMA BARANG",
    "KUANTITAS",
    "SATUAN UKURAN",
    "HARGA SATUAN (Rp.)",
    "JUMLAH HARGA (Rp.)",
    "UNTUK BAGIAN",
    "TANGGAL PENYERAHAN",
    "KET",
  ];
  for (let c = 1; c <= 11; c++) {
    wsPengeluaran.getRow(9).getCell(c).value = c;
  }
  styleHeaderRange(wsPengeluaran, 8, 9, 11);

  rowIdx = 10;
  report.outgoingGroups.forEach((group, gIdx) => {
    group.rows.forEach((row, rIdx) => {
      const r = wsPengeluaran.getRow(rowIdx++);
      r.values = [
        rIdx === 0 ? gIdx + 1 : "",
        rIdx === 0
          ? formatDateId(group.shipmentDate)
          : rIdx === 3
          ? group.sppbNo
          : "",
        row.noUrut,
        row.itemName,
        row.quantity,
        row.unit,
        row.unitPrice,
        row.totalPrice,
        rIdx === 0 ? group.workUnitFullName : "",
        rIdx === 0 ? formatDateId(group.deliveryDate) : "",
        rIdx === 0 ? group.notes ?? "" : "",
      ];
      for (let c = 1; c <= 11; c++) {
        const cell = r.getCell(c);
        cell.border = THIN_BORDER;
        cell.font = { name: "Arial", size: 9 };
      }
      [1, 3, 5, 6, 10].forEach((c) => {
        r.getCell(c).alignment = { horizontal: "center" };
      });
      r.getCell(7).numFmt = CURRENCY_FMT;
      r.getCell(8).numFmt = CURRENCY_FMT;
    });

    const subRow = wsPengeluaran.getRow(rowIdx++);
    subRow.getCell(4).value = `Jumlah (${group.workUnitName})`;
    subRow.getCell(5).value = group.totalQuantity;
    subRow.getCell(8).value = group.totalValue;
    for (let c = 1; c <= 11; c++) {
      const cell = subRow.getCell(c);
      cell.border = THIN_BORDER;
      cell.fill = TOTAL_FILL;
      cell.font = { name: "Arial", size: 9, bold: true };
    }
    subRow.getCell(5).alignment = { horizontal: "center" };
    subRow.getCell(8).numFmt = CURRENCY_FMT;
  });

  const grandPengeluaran = wsPengeluaran.getRow(rowIdx);
  grandPengeluaran.getCell(4).value = "Jumlah Total";
  grandPengeluaran.getCell(5).value = report.metrics.totalOutgoingQty;
  grandPengeluaran.getCell(8).value = report.metrics.totalOutgoingValue;
  for (let c = 1; c <= 11; c++) {
    const cell = grandPengeluaran.getCell(c);
    cell.border = THIN_BORDER;
    cell.fill = HEADER_FILL;
    cell.font = { name: "Arial", size: 9, bold: true };
  }
  grandPengeluaran.getCell(5).alignment = { horizontal: "center" };
  grandPengeluaran.getCell(8).numFmt = CURRENCY_FMT;

  // ============================================================================
  // SHEET 4: Kartu Barang (Mutasi Fisik)
  // ============================================================================
  const wsKartuBrg = workbook.addWorksheet("Kartu Barang");
  addKopDinas(wsKartuBrg, "KARTU BARANG", subtitleText);
  const dynamicUnits = Array.from(
    new Set(
      report.stockSummaries
        .map((s) => s.unit?.trim())
        .filter((u): u is string => Boolean(u))
    )
  );
  wsKartuBrg.getCell("A7").value = "SATUAN UKURAN";
  wsKartuBrg.getCell("C7").value = `: ${
    dynamicUnits.length > 0
      ? dynamicUnits.join(", ")
      : "Buah, set, meter, batang, kotak"
  }`;
  wsKartuBrg.getCell("A7").font = { name: "Arial", size: 9, bold: true };
  wsKartuBrg.getCell("C7").font = { name: "Arial", size: 9, bold: true };

  wsKartuBrg.getRow(9).values = [
    "No urut",
    "TANGGAL",
    "URAIAN",
    "MASUK",
    "KELUAR",
    "SISA",
    "KETERANGAN",
  ];
  for (let c = 1; c <= 7; c++) {
    wsKartuBrg.getRow(10).getCell(c).value = c;
  }
  styleHeaderRange(wsKartuBrg, 9, 10, 7);

  rowIdx = 11;
  report.allItemMutations.forEach((m, idx) => {
    const prev = report.allItemMutations[idx - 1];
    const isFirst = !prev || prev.itemId !== m.itemId;
    const r = wsKartuBrg.getRow(rowIdx++);
    r.values = [
      isFirst ? m.itemNo : "",
      formatDateId(m.date),
      m.itemName,
      m.type === "MASUK" ? m.inQty : "-",
      m.type === "KELUAR" ? m.outQty : "-",
      m.balanceQty,
      m.type === "MASUK"
        ? `Penerimaan (${m.counterparty})`
        : `Penyaluran (${m.counterparty})`,
    ];
    for (let c = 1; c <= 7; c++) {
      const cell = r.getCell(c);
      cell.border = THIN_BORDER;
      cell.font = { name: "Arial", size: 9 };
    }
    [1, 2, 4, 5, 6].forEach((c) => {
      r.getCell(c).alignment = { horizontal: "center" };
    });
  });

  // ============================================================================
  // SHEET 5: Kartu Persediaan (Mutasi Fisik & Rupiah)
  // ============================================================================
  const wsKartuSedia = workbook.addWorksheet("Kartu Persediaan");
  addKopDinas(wsKartuSedia, "KARTU PERSEDIAAN BARANG", subtitleText);

  wsKartuSedia.getCell("A8").value = "NO";
  wsKartuSedia.getCell("B8").value = "TANGGAL";
  wsKartuSedia.getCell("C8").value =
    "NO./TGL SURAT DASAR PENERIMAAN/PENGELUARAN";
  wsKartuSedia.getCell("D8").value = "URAIAN";
  wsKartuSedia.getCell("E8").value = "BARANG-BARANG";
  wsKartuSedia.getCell("H8").value = "HARGA SATUAN (Rp.)";
  wsKartuSedia.getCell("I8").value =
    "JUMLAH HARGA BARANG YANG DITERIMA/DIKELUARKAN/SISA";
  wsKartuSedia.getCell("L8").value = "KET";

  wsKartuSedia.getCell("E9").value = "MASUK";
  wsKartuSedia.getCell("F9").value = "KELUAR";
  wsKartuSedia.getCell("G9").value = "SISA";
  wsKartuSedia.getCell("I9").value = "BERTAMBAH";
  wsKartuSedia.getCell("J9").value = "BERKURANG";
  wsKartuSedia.getCell("K9").value = "SISA";

  wsKartuSedia.mergeCells("A8:A9");
  wsKartuSedia.mergeCells("B8:B9");
  wsKartuSedia.mergeCells("C8:C9");
  wsKartuSedia.mergeCells("D8:D9");
  wsKartuSedia.mergeCells("E8:G8");
  wsKartuSedia.mergeCells("H8:H9");
  wsKartuSedia.mergeCells("I8:K8");
  wsKartuSedia.mergeCells("L8:L9");

  for (let c = 1; c <= 12; c++) {
    wsKartuSedia.getRow(10).getCell(c).value = c;
  }
  styleHeaderRange(wsKartuSedia, 8, 10, 12);

  rowIdx = 11;
  report.stockSummaries.forEach((item, idx) => {
    const r = wsKartuSedia.getRow(rowIdx++);
    r.values = [
      item.sortOrder,
      idx === 0 ? "12-03-2026" : "",
      idx === 0
        ? "Penerimaan : Surat Pesanan No : 59/PES/BRIDA/2026 Tanggal 10 Maret 2026"
        : idx === 4
        ? "Surat Perintah Pengeluaran Barang :"
        : idx === 5
        ? "Lihat di buku pengeluaran barang"
        : "",
      item.name,
      item.incomingQty,
      item.outgoingQty,
      item.remainingQty,
      item.unitPrice,
      item.incomingValue,
      item.outgoingValue,
      item.remainingValue,
      "",
    ];
    for (let c = 1; c <= 12; c++) {
      const cell = r.getCell(c);
      cell.border = THIN_BORDER;
      cell.font = { name: "Arial", size: 9 };
    }
    [1, 2, 5, 6, 7].forEach((c) => {
      r.getCell(c).alignment = { horizontal: "center" };
    });
    [8, 9, 10, 11].forEach((c) => {
      r.getCell(c).numFmt = CURRENCY_FMT;
    });
  });

  const totalKartuSedia = wsKartuSedia.getRow(rowIdx);
  totalKartuSedia.getCell(4).value = "Jumlah Total";
  totalKartuSedia.getCell(5).value = report.metrics.totalIncomingQty;
  totalKartuSedia.getCell(6).value = report.metrics.totalOutgoingQty;
  totalKartuSedia.getCell(7).value = report.metrics.totalRemainingQty;
  totalKartuSedia.getCell(9).value = report.metrics.totalIncomingValue;
  totalKartuSedia.getCell(10).value = report.metrics.totalOutgoingValue;
  totalKartuSedia.getCell(11).value = report.metrics.totalRemainingValue;
  for (let c = 1; c <= 12; c++) {
    const cell = totalKartuSedia.getCell(c);
    cell.border = THIN_BORDER;
    cell.fill = TOTAL_FILL;
    cell.font = { name: "Arial", size: 9, bold: true };
  }
  [9, 10, 11].forEach((c) => {
    totalKartuSedia.getCell(c).numFmt = CURRENCY_FMT;
  });

  // ============================================================================
  // SHEET 6: Barang Pakai Habis (Bk Brg Pk Hbs)
  // ============================================================================
  const wsPakaiHabis = workbook.addWorksheet("Barang Pakai Habis");
  addKopDinas(wsPakaiHabis, "BUKU BARANG PAKAI HABIS", subtitleText);

  wsPakaiHabis.getCell("A8").value = "NO";
  wsPakaiHabis.getCell("B8").value = "P E N E R I M A A N";
  wsPakaiHabis.getCell("J8").value = "P E N G E L U A R A N";
  wsPakaiHabis.getCell("N8").value = "Keterangan";

  wsPakaiHabis.getCell("B9").value = "Tanggal Diterima";
  wsPakaiHabis.getCell("C9").value = "Jenis / Nama Barang";
  wsPakaiHabis.getCell("D9").value = "Merek / Ukuran";
  wsPakaiHabis.getCell("E9").value = "Tahun Pembuatan";
  wsPakaiHabis.getCell("F9").value = "Jumlah Satuan / Barang";
  wsPakaiHabis.getCell("G9").value = "Harga Satuan (Rp.)";
  wsPakaiHabis.getCell("H9").value = "Tgl / No Kontrak / SP / SPK";
  wsPakaiHabis.getCell("I9").value = "BAST Pekerjaan (Tgl & Nomor)";
  wsPakaiHabis.getCell("J9").value = "Tanggal Dikeluarkan";
  wsPakaiHabis.getCell("K9").value = "Diserahkan Kepada";
  wsPakaiHabis.getCell("L9").value = "Jumlah Satuan / Barang";
  wsPakaiHabis.getCell("M9").value = "Tgl / No. Surat Penyerahan";

  wsPakaiHabis.mergeCells("A8:A9");
  wsPakaiHabis.mergeCells("B8:I8");
  wsPakaiHabis.mergeCells("J8:M8");
  wsPakaiHabis.mergeCells("N8:N9");

  for (let c = 1; c <= 14; c++) {
    wsPakaiHabis.getRow(10).getCell(c).value = c;
  }
  styleHeaderRange(wsPakaiHabis, 8, 10, 14);

  rowIdx = 11;
  report.consumableBookRows.forEach((row, idx) => {
    const r = wsPakaiHabis.getRow(rowIdx++);
    r.values = [
      row.no,
      idx === 0
        ? formatDateId(row.receiptDate)
        : idx === 2
        ? row.bastNo
        : "",
      row.itemName,
      row.specification,
      row.manufactureYear,
      row.incomingQty,
      row.unitPrice,
      idx === 0
        ? formatDateId(row.orderDate)
        : idx === 2
        ? row.orderNo
        : "",
      idx === 0 ? `${formatDateId(row.bastDate)} / ${row.bastNo}` : "",
      idx === 0 ? formatDateId(row.shipmentDate) : "",
      idx === 0 ? "Lihat di buku pengeluaran barang" : row.deliveredTo,
      row.outgoingQty,
      idx === 0
        ? formatDateId(row.deliveryDate)
        : idx === 2
        ? "Lihat di buku surat perintah pengeluaran barang"
        : "",
      row.notes,
    ];
    for (let c = 1; c <= 14; c++) {
      const cell = r.getCell(c);
      cell.border = THIN_BORDER;
      cell.font = { name: "Arial", size: 9 };
    }
    [1, 2, 4, 5, 6, 10, 12].forEach((c) => {
      r.getCell(c).alignment = { horizontal: "center" };
    });
    r.getCell(7).numFmt = CURRENCY_FMT;
  });

  // Auto-fit column widths across all 6 worksheets
  for (const worksheet of workbook.worksheets) {
    worksheet.columns.forEach((column) => {
      let maxLen = 10;
      column.eachCell?.({ includeEmpty: false }, (cell, rowNumber) => {
        if (rowNumber >= 8) {
          const val = cell.value ? String(cell.value) : "";
          maxLen = Math.max(maxLen, Math.min(38, val.length + 4));
        }
      });
      column.width = maxLen;
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const safeCode =
    report.category.code.replace(/[^A-Za-z0-9_-]+/g, "_").toUpperCase() ||
    "BMD";
  const filename = `BUKU_TERIMA_DAN_KELUAR_${safeCode}_SMT_${semesterRoman}_${budgetYear}.xlsx`;

  return new Response(buffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

