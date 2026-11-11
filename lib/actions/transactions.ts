"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { eq } from "drizzle-orm";
import {
  db,
  ensureDbReady,
  seedDatabase,
  clearSeedAndTransactionData,
} from "@/db";
import {
  items,
  vendors,
  incomingReceipts,
  incomingItems,
  outgoingShipments,
  outgoingItems,
} from "@/db/schema";
import { INITIAL_CATEGORY } from "@/db/seed-data";
import { getFullInventoryReport } from "@/lib/services/inventory";
import { requireAuthenticatedUser } from "@/lib/auth";

const incomingRowSchema = z.object({
  mode: z.enum(["existing", "new"]),
  itemId: z.string().optional(),
  newItemName: z.string().optional(),
  newItemSpecification: z.string().optional(),
  newItemUnit: z.string().optional(),
  quantity: z.coerce.number().int().min(1, "Kuantitas minimal 1"),
  unitPrice: z.coerce.number().min(0, "Harga satuan tidak valid"),
});

const incomingReceiptSchema = z.object({
  receiptDate: z.string().min(1, "Tanggal penerimaan wajib diisi"),
  vendorMode: z.enum(["existing", "new"]).default("existing"),
  vendorId: z.string().optional(),
  newVendorName: z.string().optional(),
  newVendorAddress: z.string().optional(),
  invoiceNo: z.string().min(1, "Nomor faktur wajib diisi"),
  invoiceDate: z.string().optional(),
  bastNo: z.string().optional(),
  bastDate: z.string().optional(),
  orderNo: z.string().optional(),
  orderDate: z.string().optional(),
  semester: z.coerce.number().int().min(1).max(2).default(1),
  budgetYear: z.coerce.number().int().min(2020).max(2100).default(2026),
  notes: z.string().optional(),
  rows: z.array(incomingRowSchema).min(1, "Minimal 1 barang harus diinput"),
});

export type IncomingReceiptInput = z.infer<typeof incomingReceiptSchema>;

export async function createIncomingReceiptAction(
  rawInput: IncomingReceiptInput
): Promise<{ success: boolean; message: string; receiptId?: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    const parsed = incomingReceiptSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data form tidak valid",
      };
    }

    const data = parsed.data;

    // 1. Resolve or create vendor
    let finalVendorId = data.vendorId ?? "";
    if (data.vendorMode === "new") {
      const name = data.newVendorName?.trim();
      if (!name) {
        return { success: false, message: "Nama rekanan/vendor baru wajib diisi" };
      }
      finalVendorId = `vendor-${Date.now()}`;
      await db.insert(vendors).values({
        id: finalVendorId,
        name,
        address: data.newVendorAddress?.trim() || "Palembang",
        phone: "-",
      });
    } else if (!finalVendorId) {
      return { success: false, message: "Pilih rekanan/vendor terlebih dahulu" };
    }

    // 2. Insert receipt header (fallback dates cleanly to receiptDate when simplified)
    const effectiveInvoiceDate = data.invoiceDate?.trim() || data.receiptDate;
    const effectiveBastDate = data.bastDate?.trim() || data.receiptDate;
    const effectiveBastNo = data.bastNo?.trim() || "-";
    const receiptId = `rec-${Date.now()}`;
    await db.insert(incomingReceipts).values({
      id: receiptId,
      receiptDate: new Date(`${data.receiptDate}T08:00:00.000Z`),
      vendorId: finalVendorId,
      invoiceNo: data.invoiceNo.trim(),
      invoiceDate: new Date(`${effectiveInvoiceDate}T08:00:00.000Z`),
      bastNo: effectiveBastNo,
      bastDate: new Date(`${effectiveBastDate}T08:00:00.000Z`),
      orderNo: data.orderNo?.trim() || null,
      orderDate: data.orderDate
        ? new Date(`${data.orderDate}T08:00:00.000Z`)
        : null,
      semester: data.semester,
      budgetYear: data.budgetYear,
      notes: data.notes?.trim() || null,
    });

    // 3. Process items
    const existingItemsCount = (await db.select({ id: items.id }).from(items)).length;
    for (let idx = 0; idx < data.rows.length; idx++) {
      const row = data.rows[idx];
      let targetItemId = row.itemId ?? "";

      if (row.mode === "new") {
        const name = row.newItemName?.trim();
        if (!name) {
          return {
            success: false,
            message: `Nama barang baru pada baris ke-${idx + 1} wajib diisi`,
          };
        }
        targetItemId = `item-custom-${Date.now()}-${idx}`;
        await db.insert(items).values({
          id: targetItemId,
          categoryId: INITIAL_CATEGORY.id,
          name,
          specification: row.newItemSpecification?.trim() || "-",
          manufactureYear: data.budgetYear,
          unit: row.newItemUnit?.trim() || "Buah",
          defaultPrice: row.unitPrice,
          minimumStock: 2,
          sortOrder: existingItemsCount + idx + 1,
        });
      } else {
        if (!targetItemId) {
          return {
            success: false,
            message: `Pilih barang pada baris ke-${idx + 1}`,
          };
        }
        // Update defaultPrice to latest purchase price
        await db
          .update(items)
          .set({ defaultPrice: row.unitPrice, updatedAt: new Date() })
          .where(eq(items.id, targetItemId));
      }

      await db.insert(incomingItems).values({
        id: `inc-item-${Date.now()}-${idx}`,
        receiptId,
        itemId: targetItemId,
        quantity: row.quantity,
        unitPrice: row.unitPrice,
        totalPrice: row.quantity * row.unitPrice,
      });
    }

    revalidatePath("/");
    revalidatePath("/transaksi/masuk");
    revalidatePath("/transaksi/keluar");
    revalidatePath("/laporan");

    return {
      success: true,
      message: `Transaksi Penerimaan (${data.invoiceNo}) berhasil disimpan! Seluruh 6 laporan telah diperbarui otomatis.`,
      receiptId,
    };
  } catch (err) {
    console.error("Error createIncomingReceiptAction:", err);
    return {
      success: false,
      message:
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan transaksi masuk",
    };
  }
}

const outgoingRowSchema = z.object({
  itemId: z.string().min(1, "Barang wajib dipilih"),
  quantity: z.coerce.number().int().min(1, "Kuantitas keluar minimal 1"),
});

const outgoingShipmentSchema = z.object({
  shipmentDate: z.string().min(1, "Tanggal penyaluran wajib diisi"),
  sppbNo: z.string().min(1, "Nomor SPPB wajib diisi"),
  sppbDate: z.string().optional(),
  workUnitId: z.string().min(1, "Unit kerja penerima wajib dipilih"),
  deliveryDate: z.string().optional(),
  quarter: z.coerce.number().int().min(1).max(4).optional(),
  semester: z.coerce.number().int().min(1).max(2).default(1),
  budgetYear: z.coerce.number().int().min(2020).max(2100).default(2026),
  recipientName: z.string().optional(),
  notes: z.string().optional(),
  rows: z.array(outgoingRowSchema).min(1, "Minimal 1 barang harus dikeluarkan"),
});

export type OutgoingShipmentInput = z.infer<typeof outgoingShipmentSchema>;

export async function createOutgoingShipmentAction(
  rawInput: OutgoingShipmentInput
): Promise<{ success: boolean; message: string; shipmentId?: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    const parsed = outgoingShipmentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data form tidak valid",
      };
    }

    const data = parsed.data;

    // Fetch current stock summary to strictly validate stock availability
    const report = await getFullInventoryReport(data.semester, data.budgetYear);
    const stockMap = new Map(
      report.stockSummaries.map((s) => [s.itemId, s])
    );

    // Aggregate requested quantities per item in case the user selected the same item twice
    const requestedPerItem = new Map<string, number>();
    for (const row of data.rows) {
      requestedPerItem.set(
        row.itemId,
        (requestedPerItem.get(row.itemId) ?? 0) + row.quantity
      );
    }

    for (const [itemId, totalRequested] of requestedPerItem.entries()) {
      const stock = stockMap.get(itemId);
      if (!stock) {
        return {
          success: false,
          message: `Barang dengan ID ${itemId} tidak ditemukan.`,
        };
      }
      if (totalRequested > stock.remainingQty) {
        return {
          success: false,
          message: `Stok tidak mencukupi untuk "${stock.name}"! Sisa stok saat ini: ${stock.remainingQty} ${stock.unit}, diminta keluar: ${totalRequested} ${stock.unit}.`,
        };
      }
    }

    const shipmentId = `ship-${Date.now()}`;
    const effectiveSppbDate = data.sppbDate?.trim() || data.shipmentDate;
    const effectiveDeliveryDate = data.deliveryDate?.trim() || data.shipmentDate;
    const shipMonth = new Date(`${data.shipmentDate}T08:00:00.000Z`).getUTCMonth() + 1;
    const effectiveQuarter = data.quarter ?? Math.min(4, Math.max(1, Math.ceil(shipMonth / 3)));

    await db.insert(outgoingShipments).values({
      id: shipmentId,
      shipmentDate: new Date(`${data.shipmentDate}T08:00:00.000Z`),
      sppbNo: data.sppbNo.trim(),
      sppbDate: new Date(`${effectiveSppbDate}T08:00:00.000Z`),
      workUnitId: data.workUnitId,
      deliveryDate: new Date(`${effectiveDeliveryDate}T08:00:00.000Z`),
      quarter: effectiveQuarter,
      semester: data.semester,
      budgetYear: data.budgetYear,
      recipientName: data.recipientName?.trim() || null,
      notes: data.notes?.trim() || null,
    });

    for (let idx = 0; idx < data.rows.length; idx++) {
      const row = data.rows[idx];
      const stock = stockMap.get(row.itemId)!;
      const unitPrice = stock.unitPrice;

      await db.insert(outgoingItems).values({
        id: `out-item-${Date.now()}-${idx}`,
        shipmentId,
        itemId: row.itemId,
        quantity: row.quantity,
        unitPrice,
        totalPrice: row.quantity * unitPrice,
      });
    }

    revalidatePath("/");
    revalidatePath("/transaksi/masuk");
    revalidatePath("/transaksi/keluar");
    revalidatePath("/laporan");

    return {
      success: true,
      message: `Transaksi Pengeluaran (${data.sppbNo}) berhasil disimpan! Sisa stok & laporan penyaluran otomatis diperbarui.`,
      shipmentId,
    };
  } catch (err) {
    console.error("Error createOutgoingShipmentAction:", err);
    return {
      success: false,
      message:
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan transaksi keluar",
    };
  }
}

export async function resetDatabaseToInitialExcelAction(): Promise<{
  success: boolean;
  message: string;
}> {
  try {
    await requireAuthenticatedUser();
    await seedDatabase(true);
    revalidatePath("/");
    revalidatePath("/transaksi/masuk");
    revalidatePath("/transaksi/keluar");
    revalidatePath("/laporan");
    return {
      success: true,
      message:
        "Data referensi contoh (18 barang Excel, Total Rp 7.516.000) berhasil dimuat kembali!",
    };
  } catch (err) {
    console.error("Error resetDatabaseToInitialExcelAction:", err);
    return {
      success: false,
      message: "Gagal memuat data contoh.",
    };
  }
}

export async function clearAllDataForOfficialUseAction(): Promise<{
  success: boolean;
  message: string;
}> {
  try {
    await requireAuthenticatedUser();
    await clearSeedAndTransactionData();
    revalidatePath("/");
    revalidatePath("/transaksi/masuk");
    revalidatePath("/transaksi/keluar");
    revalidatePath("/laporan");
    return {
      success: true,
      message:
        "Seluruh data contoh/referensi berhasil dikosongkan! Buku kerja sekarang bersih dan siap digunakan secara resmi.",
    };
  } catch (err) {
    console.error("Error clearAllDataForOfficialUseAction:", err);
    return {
      success: false,
      message: "Gagal mengosongkan data.",
    };
  }
}

