"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, asc, eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import {
  categories,
  incomingItems,
  incomingReceipts,
  items,
  outgoingItems,
  outgoingShipments,
  vendors,
  workUnits,
} from "@/db/schema";
import { INITIAL_CATEGORY, INITIAL_VENDOR } from "@/db/seed-data";
import { requireAuthenticatedUser } from "@/lib/auth";
import { getFullInventoryReport } from "@/lib/services/inventory";

const unifiedRowSchema = z.object({
  itemMode: z.enum(["new", "existing"]),
  itemId: z.string().optional(),
  name: z.string().optional(),
  specification: z.string().optional(),
  unit: z.string().max(50, "Nama satuan maksimal 50 karakter").default("Buah"),
  unitPrice: z.coerce.number().min(0, "Harga satuan tidak valid"),
  incomingQty: z.coerce.number().int().min(0, "Jumlah masuk minimal 0"),
  qtyBrida: z.coerce.number().int().min(0).default(0),
  qtySstp: z.coerce.number().int().min(0).default(0),
  qtyKrs: z.coerce.number().int().min(0).default(0),
});

const unifiedProcurementSchema = z.object({
  receiptMode: z.enum(["existing", "new"]),
  receiptId: z.string().optional(),
  receiptDate: z.string().min(1, "Tanggal surat/penerimaan wajib diisi"),
  vendorMode: z.enum(["existing", "new"]).default("existing"),
  vendorId: z.string().optional(),
  newVendorName: z.string().optional(),
  newVendorAddress: z.string().optional(),
  invoiceNo: z.string().optional(),
  invoiceDate: z.string().optional(),
  bastNo: z.string().optional(),
  bastDate: z.string().optional(),
  orderNo: z.string().optional(),
  orderDate: z.string().optional(),
  semester: z.coerce.number().int().min(1).max(2).default(1),
  budgetYear: z.coerce.number().int().min(2020).max(2100).default(2026),
  notes: z.string().optional(),
  rows: z.array(unifiedRowSchema).min(1, "Minimal 1 barang harus diisi"),
});

export type UnifiedEntryRowInput = z.infer<typeof unifiedRowSchema>;
export type UnifiedProcurementPayload = z.infer<typeof unifiedProcurementSchema>;

function revalidateUnifiedPaths() {
  revalidatePath("/");
  revalidatePath("/input");
  revalidatePath("/laporan");
  revalidatePath("/pengaturan");
  revalidatePath("/transaksi/masuk");
  revalidatePath("/transaksi/keluar");
}

/**
 * Saves one or more items and their unit distributions (BRIDA, SSTP, KRS)
 * in a single unified flow, updating all 6 official reports automatically.
 */
export async function saveUnifiedProcurementAction(
  rawInput: UnifiedProcurementPayload
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();

    const parsed = unifiedProcurementSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data form belum lengkap.",
      };
    }

    const data = parsed.data;
    const semester = data.semester === 2 ? 2 : 1;
    const budgetYear = data.budgetYear || 2026;
    const timestamp = Date.now();

    // Pre-fetch current period stock summaries to validate existing item allocations
    const currentReport = await getFullInventoryReport(semester, budgetYear);
    const stockRemainingMap = new Map(
      currentReport.stockSummaries.map((s) => [s.itemId, s.remainingQty])
    );
    const existingItemMap = new Map(
      currentReport.stockSummaries.map((s) => [s.itemId, s])
    );

    // Pre-validate every row before mutating the database
    for (let idx = 0; idx < data.rows.length; idx++) {
      const row = data.rows[idx];
      const label = `Baris ke-${idx + 1}`;
      const totalOut = row.qtyBrida + row.qtySstp + row.qtyKrs;

      if (row.itemMode === "new") {
        if (!row.name?.trim()) {
          return {
            success: false,
            message: `${label}: Nama barang wajib diisi.`,
          };
        }
        if (row.incomingQty <= 0 && totalOut <= 0) {
          return {
            success: false,
            message: `${label}: Jumlah barang masuk harus lebih dari 0.`,
          };
        }
        if (totalOut > row.incomingQty) {
          return {
            success: false,
            message: `${label} ("${row.name.trim()}"): Total pembagian ke unit (${totalOut}) melebihi jumlah barang masuk (${row.incomingQty}).`,
          };
        }
      } else {
        if (!row.itemId || !existingItemMap.has(row.itemId)) {
          return {
            success: false,
            message: `${label}: Barang yang dipilih tidak ditemukan.`,
          };
        }
        const currentRemaining = stockRemainingMap.get(row.itemId) ?? 0;
        const availableAfterIncoming = currentRemaining + row.incomingQty;
        if (totalOut > availableAfterIncoming) {
          const itemName = existingItemMap.get(row.itemId)?.name ?? "Barang";
          return {
            success: false,
            message: `${label} ("${itemName}"): Total pembagian (${totalOut}) melebihi stok tersedia (${availableAfterIncoming}).`,
          };
        }
        if (row.incomingQty <= 0 && totalOut <= 0) {
          return {
            success: false,
            message: `${label}: Isi jumlah barang masuk atau jumlah pembagian minimal 1.`,
          };
        }
        stockRemainingMap.set(row.itemId, availableAfterIncoming - totalOut);
      }
    }

    const hasAnyIncoming = data.rows.some((r) => r.incomingQty > 0);
    let targetReceiptId = "";

    // Resolve receipt if there is at least 1 incoming item
    if (hasAnyIncoming) {
      if (data.receiptMode === "existing" && data.receiptId?.trim()) {
        const foundReceipt = await db
          .select()
          .from(incomingReceipts)
          .where(eq(incomingReceipts.id, data.receiptId.trim()));
        if (foundReceipt[0]) {
          targetReceiptId = foundReceipt[0].id;
        }
      }

      if (!targetReceiptId) {
        let finalVendorId = data.vendorId?.trim() || "";
        if (data.vendorMode === "new") {
          const vName = data.newVendorName?.trim();
          if (!vName) {
            return {
              success: false,
              message: "Nama Rekanan / CV baru wajib diisi.",
            };
          }
          finalVendorId = `vendor-${timestamp}`;
          await db.insert(vendors).values({
            id: finalVendorId,
            name: vName,
            address: data.newVendorAddress?.trim() || "Palembang",
            phone: "-",
          });
        } else if (!finalVendorId) {
          await db
            .insert(vendors)
            .values(INITIAL_VENDOR)
            .onConflictDoNothing();
          finalVendorId = INITIAL_VENDOR.id;
        }

        const invoiceNo = data.invoiceNo?.trim();
        if (!invoiceNo) {
          return {
            success: false,
            message: "Nomor Faktur / Nota wajib diisi untuk faktur baru.",
          };
        }

        const effectiveInvoiceDate =
          data.invoiceDate?.trim() || data.receiptDate;
        const effectiveBastDate = data.bastDate?.trim() || data.receiptDate;
        const effectiveBastNo = data.bastNo?.trim() || "-";

        targetReceiptId = `rec-${timestamp}`;
        await db.insert(incomingReceipts).values({
          id: targetReceiptId,
          receiptDate: new Date(`${data.receiptDate}T08:00:00.000Z`),
          vendorId: finalVendorId,
          invoiceNo,
          invoiceDate: new Date(`${effectiveInvoiceDate}T08:00:00.000Z`),
          bastNo: effectiveBastNo,
          bastDate: new Date(`${effectiveBastDate}T08:00:00.000Z`),
          orderNo: data.orderNo?.trim() || null,
          orderDate: data.orderDate?.trim()
            ? new Date(`${data.orderDate.trim()}T08:00:00.000Z`)
            : null,
          semester,
          budgetYear,
          notes:
            data.notes?.trim() || "Pengadaan Komponen Alat Listrik & Elektronik",
        });
      }
    }

    // Prepare unit & shipment lookup for outgoing allocations
    const allUnits = await db
      .select()
      .from(workUnits)
      .orderBy(asc(workUnits.sortOrder));
    const periodShipments = await db
      .select()
      .from(outgoingShipments)
      .where(
        and(
          eq(outgoingShipments.semester, semester),
          eq(outgoingShipments.budgetYear, budgetYear)
        )
      )
      .orderBy(asc(outgoingShipments.shipmentDate));

    const shipmentByUnitId = new Map<string, typeof outgoingShipments.$inferSelect>();
    for (const s of periodShipments) {
      if (!shipmentByUnitId.has(s.workUnitId)) {
        shipmentByUnitId.set(s.workUnitId, s);
      }
    }

    const existingItemsList = await db.select({ id: items.id }).from(items);
    let nextSortOrder = existingItemsList.length + 1;

    // Ensure base category exists
    await db
      .insert(categories)
      .values(INITIAL_CATEGORY)
      .onConflictDoNothing();

    const unitDate = new Date(`${data.receiptDate}T08:00:00.000Z`);
    const shipMonth = unitDate.getUTCMonth() + 1;
    const effectiveQuarter = Math.min(4, Math.max(1, Math.ceil(shipMonth / 3)));

    for (let idx = 0; idx < data.rows.length; idx++) {
      const row = data.rows[idx];
      let targetItemId = row.itemId?.trim() || "";
      const unitPrice = Math.max(0, Number(row.unitPrice) || 0);
      const spec = row.specification?.trim() || "-";
      const unitLabel = row.unit?.trim() || "Buah";

      if (row.itemMode === "new") {
        targetItemId = `item-ale-${timestamp}-${idx}`;
        await db.insert(items).values({
          id: targetItemId,
          categoryId: INITIAL_CATEGORY.id,
          name: row.name!.trim(),
          specification: spec,
          manufactureYear: budgetYear,
          unit: unitLabel,
          defaultPrice: unitPrice,
          minimumStock: 2,
          sortOrder: nextSortOrder++,
        });
      } else {
        await db
          .update(items)
          .set({
            defaultPrice: unitPrice,
            updatedAt: new Date(),
          })
          .where(eq(items.id, targetItemId));
      }

      if (row.incomingQty > 0 && targetReceiptId) {
        await db.insert(incomingItems).values({
          id: `inc-${timestamp}-${idx}`,
          receiptId: targetReceiptId,
          itemId: targetItemId,
          quantity: row.incomingQty,
          unitPrice,
          totalPrice: row.incomingQty * unitPrice,
        });
      }

      const unitAllocations: { alias: string; qty: number; sppbIdx: string }[] =
        [
          { alias: "BRIDA", qty: row.qtyBrida, sppbIdx: "01" },
          { alias: "SSTP", qty: row.qtySstp, sppbIdx: "02" },
          { alias: "KRS", qty: row.qtyKrs, sppbIdx: "03" },
        ];

      for (const alloc of unitAllocations) {
        if (alloc.qty <= 0) continue;
        const unitObj = allUnits.find((u) => u.alias === alloc.alias);
        if (!unitObj) continue;

        let ship = shipmentByUnitId.get(unitObj.id);
        if (!ship) {
          const newShipId = `ship-${unitObj.id}-${semester}-${budgetYear}-${timestamp}`;
          const sppbNo = `000.2.3.1/${alloc.sppbIdx}/SPPB/BRIDA.I.3/${budgetYear}`;
          const newShip = {
            id: newShipId,
            shipmentDate: unitDate,
            sppbNo,
            sppbDate: unitDate,
            workUnitId: unitObj.id,
            deliveryDate: unitDate,
            quarter: effectiveQuarter,
            semester,
            budgetYear,
            recipientName: `Pengurus Barang ${unitObj.name}`,
            notes: `Penyaluran ke ${unitObj.name}`,
          };
          await db.insert(outgoingShipments).values(newShip);
          ship = { ...newShip, createdAt: new Date() };
          shipmentByUnitId.set(unitObj.id, ship);
        }

        await db.insert(outgoingItems).values({
          id: `out-${timestamp}-${idx}-${alloc.alias}`,
          shipmentId: ship.id,
          itemId: targetItemId,
          quantity: alloc.qty,
          unitPrice,
          totalPrice: alloc.qty * unitPrice,
        });
      }
    }

    revalidateUnifiedPaths();
    return {
      success: true,
      message: `${data.rows.length} baris barang & pembagian berhasil disimpan! Seluruh 6 buku laporan telah diperbarui otomatis.`,
    };
  } catch (err) {
    console.error("saveUnifiedProcurementAction error:", err);
    return {
      success: false,
      message:
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan data.",
    };
  }
}
