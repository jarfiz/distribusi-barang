"use server";

import { revalidatePath } from "next/cache";
import { eq, and, asc } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import {
  categories,
  items,
  vendors,
  workUnits,
  incomingReceipts,
  incomingItems,
  outgoingShipments,
  outgoingItems,
} from "@/db/schema";
import { INITIAL_CATEGORY, INITIAL_VENDOR } from "@/db/seed-data";
import { requireAuthenticatedUser } from "@/lib/auth";

function revalidateAll() {
  revalidatePath("/");
  revalidatePath("/transaksi/masuk");
  revalidatePath("/transaksi/keluar");
  revalidatePath("/laporan");
}

// ============================================================================
// 1. TABEL UTAMA EXCEL: TAMBAH / EDIT / HAPUS BARIS BARANG & PEMBAGIAN LANGSUNG
// ============================================================================

export interface QuickSpreadsheetRowPayload {
  itemId?: string;
  name: string;
  specification: string;
  manufactureYear: number;
  unit: string;
  unitPrice: number;
  incomingQty: number;
  qtyBrida: number;
  qtySstp: number;
  qtyKrs: number;
  semester?: number;
  budgetYear?: number;
}

export async function saveQuickSpreadsheetRowAction(
  payload: QuickSpreadsheetRowPayload
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();

    const name = payload.name?.trim();
    if (!name) {
      return { success: false, message: "Nama barang tidak boleh kosong." };
    }

    const incomingQty = Math.max(0, Math.round(Number(payload.incomingQty) || 0));
    const qtyBrida = Math.max(0, Math.round(Number(payload.qtyBrida) || 0));
    const qtySstp = Math.max(0, Math.round(Number(payload.qtySstp) || 0));
    const qtyKrs = Math.max(0, Math.round(Number(payload.qtyKrs) || 0));
    const unitPrice = Math.max(0, Number(payload.unitPrice) || 0);
    const totalOut = qtyBrida + qtySstp + qtyKrs;

    if (totalOut > incomingQty) {
      return {
        success: false,
        message: `Jumlah keluar (${totalOut}) tidak boleh melebihi jumlah barang masuk (${incomingQty})!`,
      };
    }

    const semester = payload.semester || 1;
    const budgetYear = payload.budgetYear || 2026;
    const spec = payload.specification?.trim() || "-";
    const unit = payload.unit?.trim() || "Buah";
    const manufactureYear = Number(payload.manufactureYear) || budgetYear;

    let targetItemId = payload.itemId?.trim() || "";

    if (targetItemId) {
      await db
        .update(items)
        .set({
          name,
          specification: spec,
          manufactureYear,
          unit,
          defaultPrice: unitPrice,
          updatedAt: new Date(),
        })
        .where(eq(items.id, targetItemId));
    } else {
      const existingItems = await db.select().from(items);
      targetItemId = `item-ale-${Date.now()}`;
      await db.insert(items).values({
        id: targetItemId,
        categoryId: INITIAL_CATEGORY.id,
        name,
        specification: spec,
        manufactureYear,
        unit,
        defaultPrice: unitPrice,
        minimumStock: 2,
        sortOrder: existingItems.length + 1,
      });
    }

    // Ensure there is at least 1 receipt in this period
    const periodReceipts = await db
      .select()
      .from(incomingReceipts)
      .where(
        and(
          eq(incomingReceipts.semester, semester),
          eq(incomingReceipts.budgetYear, budgetYear)
        )
      )
      .orderBy(asc(incomingReceipts.receiptDate));

    let primaryReceiptId = periodReceipts[0]?.id;
    if (!primaryReceiptId) {
      primaryReceiptId = `receipt-${semester}-${budgetYear}`;
      await db.insert(incomingReceipts).values({
        id: primaryReceiptId,
        receiptDate: new Date(`${budgetYear}-03-12T08:00:00.000Z`),
        vendorId: INITIAL_VENDOR.id,
        invoiceNo: `08/SJ/III/${budgetYear}`,
        invoiceDate: new Date(`${budgetYear}-03-12T08:00:00.000Z`),
        bastNo: `61/BA/STP/BRIDA/${budgetYear}`,
        bastDate: new Date(`${budgetYear}-03-12T08:00:00.000Z`),
        orderNo: `59/PES/BRIDA/${budgetYear}`,
        orderDate: new Date(`${budgetYear}-03-10T08:00:00.000Z`),
        semester,
        budgetYear,
        notes: "Penerimaan Barang Komponen ALE",
      });
    }

    // Replace incoming_items for this item in the selected period's receipts
    for (const r of periodReceipts) {
      await db
        .delete(incomingItems)
        .where(
          and(
            eq(incomingItems.receiptId, r.id),
            eq(incomingItems.itemId, targetItemId)
          )
        );
    }

    if (incomingQty > 0) {
      await db.insert(incomingItems).values({
        id: `inc-${primaryReceiptId}-${targetItemId}`,
        receiptId: primaryReceiptId,
        itemId: targetItemId,
        quantity: incomingQty,
        unitPrice,
        totalPrice: incomingQty * unitPrice,
      });
    }

    // Sync outgoing_items for the 3 units (BRIDA, SSTP, KRS)
    const allUnits = await db.select().from(workUnits);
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

    for (const s of periodShipments) {
      await db
        .delete(outgoingItems)
        .where(
          and(
            eq(outgoingItems.shipmentId, s.id),
            eq(outgoingItems.itemId, targetItemId)
          )
        );
    }

    const unitAllocations: { alias: string; qty: number; sppbIdx: string }[] = [
      { alias: "BRIDA", qty: qtyBrida, sppbIdx: "01" },
      { alias: "SSTP", qty: qtySstp, sppbIdx: "02" },
      { alias: "KRS", qty: qtyKrs, sppbIdx: "03" },
    ];

    for (const alloc of unitAllocations) {
      const unitObj = allUnits.find((u) => u.alias === alloc.alias);
      if (!unitObj) continue;

      let ship = periodShipments.find((s) => s.workUnitId === unitObj.id);
      if (!ship) {
        const newShipId = `ship-${unitObj.id}-${semester}-${budgetYear}`;
        await db.insert(outgoingShipments).values({
          id: newShipId,
          shipmentDate: new Date(`${budgetYear}-03-16T08:00:00.000Z`),
          sppbNo: `000.2.3.1/${alloc.sppbIdx}/SPPB/BRIDA.I.3/${budgetYear}`,
          sppbDate: new Date(`${budgetYear}-03-16T08:00:00.000Z`),
          workUnitId: unitObj.id,
          deliveryDate: new Date(`${budgetYear}-03-17T08:00:00.000Z`),
          quarter: semester === 1 ? 1 : 3,
          semester,
          budgetYear,
          recipientName: `Pengurus Barang ${unitObj.name}`,
          notes: `Penyaluran ke ${unitObj.name}`,
        });
        ship = {
          id: newShipId,
          shipmentDate: new Date(`${budgetYear}-03-16T08:00:00.000Z`),
          sppbNo: `000.2.3.1/${alloc.sppbIdx}/SPPB/BRIDA.I.3/${budgetYear}`,
          sppbDate: new Date(`${budgetYear}-03-16T08:00:00.000Z`),
          workUnitId: unitObj.id,
          deliveryDate: new Date(`${budgetYear}-03-17T08:00:00.000Z`),
          quarter: semester === 1 ? 1 : 3,
          semester,
          budgetYear,
          recipientName: `Pengurus Barang ${unitObj.name}`,
          notes: `Penyaluran ke ${unitObj.name}`,
          createdAt: new Date(),
        };
      }

      if (alloc.qty > 0) {
        await db.insert(outgoingItems).values({
          id: `out-${ship.id}-${targetItemId}`,
          shipmentId: ship.id,
          itemId: targetItemId,
          quantity: alloc.qty,
          unitPrice,
          totalPrice: alloc.qty * unitPrice,
        });
      }
    }

    revalidateAll();
    return {
      success: true,
      message: `Data barang "${name}" berhasil disimpan dan 6 laporan telah diperbarui!`,
    };
  } catch (err) {
    console.error("saveQuickSpreadsheetRowAction error:", err);
    return {
      success: false,
      message:
        err instanceof Error ? err.message : "Gagal menyimpan baris barang.",
    };
  }
}

export async function deleteItemCascadeAction(
  itemId: string
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    const target = await db.select().from(items).where(eq(items.id, itemId));
    const itemName = target[0]?.name ?? "Barang";

    await db.delete(outgoingItems).where(eq(outgoingItems.itemId, itemId));
    await db.delete(incomingItems).where(eq(incomingItems.itemId, itemId));
    await db.delete(items).where(eq(items.id, itemId));

    revalidateAll();
    return {
      success: true,
      message: `Barang "${itemName}" beserta riwayat mutasinya berhasil dihapus.`,
    };
  } catch (err) {
    console.error("deleteItemCascadeAction error:", err);
    return {
      success: false,
      message: "Gagal menghapus barang.",
    };
  }
}

// ============================================================================
// 2. CRUD DOKUMEN SURAT / FAKTUR PENERIMAAN (BUKU TERIMA)
// ============================================================================

export interface UpdateReceiptHeaderPayload {
  receiptId: string;
  receiptDate: string;
  vendorId: string;
  invoiceNo: string;
  invoiceDate: string;
  bastNo: string;
  bastDate: string;
  orderNo: string;
  orderDate: string;
  notes?: string;
  semester?: number;
  budgetYear?: number;
}

export async function updateReceiptHeaderAction(
  payload: UpdateReceiptHeaderPayload
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    const semester = payload.semester || 1;
    const budgetYear = payload.budgetYear || 2026;
    const vendorId = payload.vendorId || INITIAL_VENDOR.id;
    const effectiveInvoiceDate = payload.invoiceDate?.trim() || payload.receiptDate;
    const effectiveBastDate = payload.bastDate?.trim() || payload.receiptDate;
    const effectiveBastNo = payload.bastNo?.trim() || "-";

    if (!payload.receiptId || payload.receiptId === "NEW") {
      const newReceiptId = `receipt-${semester}-${budgetYear}-${Date.now()}`;
      await db.insert(incomingReceipts).values({
        id: newReceiptId,
        receiptDate: new Date(`${payload.receiptDate}T08:00:00.000Z`),
        vendorId,
        invoiceNo: payload.invoiceNo.trim(),
        invoiceDate: new Date(`${effectiveInvoiceDate}T08:00:00.000Z`),
        bastNo: effectiveBastNo,
        bastDate: new Date(`${effectiveBastDate}T08:00:00.000Z`),
        orderNo: payload.orderNo?.trim() || null,
        orderDate: payload.orderDate
          ? new Date(`${payload.orderDate}T08:00:00.000Z`)
          : null,
        semester,
        budgetYear,
        notes: payload.notes?.trim() || "Penerimaan Barang Persediaan",
      });
    } else {
      await db
        .update(incomingReceipts)
        .set({
          receiptDate: new Date(`${payload.receiptDate}T08:00:00.000Z`),
          vendorId,
          invoiceNo: payload.invoiceNo.trim(),
          invoiceDate: new Date(`${effectiveInvoiceDate}T08:00:00.000Z`),
          bastNo: effectiveBastNo,
          bastDate: new Date(`${effectiveBastDate}T08:00:00.000Z`),
          orderNo: payload.orderNo?.trim() || null,
          orderDate: payload.orderDate
            ? new Date(`${payload.orderDate}T08:00:00.000Z`)
            : null,
          notes: payload.notes?.trim() || null,
        })
        .where(eq(incomingReceipts.id, payload.receiptId));
    }

    revalidateAll();
    return {
      success: true,
      message: "Nomor & Tanggal Dokumen Penerimaan (Faktur/BAST/SP) berhasil disimpan!",
    };
  } catch (err) {
    console.error("updateReceiptHeaderAction error:", err);
    return {
      success: false,
      message: "Gagal memperbarui dokumen penerimaan.",
    };
  }
}

export async function deleteIncomingReceiptAction(
  receiptId: string
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    await db
      .delete(incomingItems)
      .where(eq(incomingItems.receiptId, receiptId));
    await db
      .delete(incomingReceipts)
      .where(eq(incomingReceipts.id, receiptId));
    revalidateAll();
    return {
      success: true,
      message: "Dokumen Faktur Penerimaan berhasil dihapus.",
    };
  } catch (err) {
    console.error("deleteIncomingReceiptAction error:", err);
    return {
      success: false,
      message: "Gagal menghapus dokumen penerimaan.",
    };
  }
}

export interface UpdateIncomingItemRowPayload {
  incomingItemId: string;
  quantity: number;
  unitPrice: number;
  itemName?: string;
  specification?: string;
  unit?: string;
  receiptDate?: string;
  vendorId?: string;
  invoiceNo?: string;
  invoiceDate?: string;
  bastNo?: string;
  bastDate?: string;
  orderNo?: string;
  orderDate?: string;
  notes?: string;
}

export async function updateIncomingItemRowAction(
  payload: UpdateIncomingItemRowPayload
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    const qty = Math.max(1, Math.round(Number(payload.quantity) || 1));
    const price = Math.max(0, Number(payload.unitPrice) || 0);

    const existing = await db
      .select()
      .from(incomingItems)
      .where(eq(incomingItems.id, payload.incomingItemId));

    const existingRow = existing[0];
    if (!existingRow) {
      return {
        success: false,
        message: "Baris penerimaan tidak ditemukan.",
      };
    }

    const parentReceipts = await db
      .select()
      .from(incomingReceipts)
      .where(eq(incomingReceipts.id, existingRow.receiptId));

    const receipt = parentReceipts[0];
    if (!receipt) {
      return {
        success: false,
        message: "Dokumen faktur penerimaan tidak ditemukan.",
      };
    }

    // Validate item fields if provided
    let nextName: string | undefined;
    if (payload.itemName !== undefined) {
      nextName = payload.itemName.trim();
      if (!nextName) {
        return {
          success: false,
          message: "Nama barang tidak boleh kosong.",
        };
      }
    }

    let nextUnit: string | undefined;
    if (payload.unit !== undefined) {
      nextUnit = payload.unit.trim() || "Buah";
      if (nextUnit.length > 50) {
        return {
          success: false,
          message: "Nama satuan maksimal 50 karakter.",
        };
      }
    }

    // Stock protection: total incoming in this period must remain >= total outgoing
    const periodIncomingRows = await db
      .select({
        id: incomingItems.id,
        quantity: incomingItems.quantity,
      })
      .from(incomingItems)
      .innerJoin(
        incomingReceipts,
        eq(incomingItems.receiptId, incomingReceipts.id)
      )
      .where(
        and(
          eq(incomingItems.itemId, existingRow.itemId),
          eq(incomingReceipts.semester, receipt.semester),
          eq(incomingReceipts.budgetYear, receipt.budgetYear)
        )
      );

    const otherIncomingQty = periodIncomingRows
      .filter((r) => r.id !== payload.incomingItemId)
      .reduce((acc, r) => acc + r.quantity, 0);
    const projectedIncoming = otherIncomingQty + qty;

    const periodOutgoingRows = await db
      .select({
        quantity: outgoingItems.quantity,
      })
      .from(outgoingItems)
      .innerJoin(
        outgoingShipments,
        eq(outgoingItems.shipmentId, outgoingShipments.id)
      )
      .where(
        and(
          eq(outgoingItems.itemId, existingRow.itemId),
          eq(outgoingShipments.semester, receipt.semester),
          eq(outgoingShipments.budgetYear, receipt.budgetYear)
        )
      );

    const totalOutgoing = periodOutgoingRows.reduce(
      (acc, r) => acc + r.quantity,
      0
    );

    if (projectedIncoming < totalOutgoing) {
      return {
        success: false,
        message: `Kuantitas masuk (${qty}) tidak boleh dikurangi hingga total masuk (${projectedIncoming}) lebih kecil dari jumlah yang sudah disalurkan ke Unit Kerja (${totalOutgoing}).`,
      };
    }

    // Validate receipt document fields if any provided
    const hasReceiptPatch =
      payload.receiptDate !== undefined ||
      payload.vendorId !== undefined ||
      payload.invoiceNo !== undefined ||
      payload.invoiceDate !== undefined ||
      payload.bastNo !== undefined ||
      payload.bastDate !== undefined ||
      payload.orderNo !== undefined ||
      payload.orderDate !== undefined ||
      payload.notes !== undefined;

    if (hasReceiptPatch && payload.invoiceNo !== undefined && !payload.invoiceNo.trim()) {
      return {
        success: false,
        message: "Nomor faktur wajib diisi.",
      };
    }

    // Update master item
    const itemPatch: {
      defaultPrice: number;
      updatedAt: Date;
      name?: string;
      specification?: string;
      unit?: string;
    } = {
      defaultPrice: price,
      updatedAt: new Date(),
    };
    if (nextName !== undefined) itemPatch.name = nextName;
    if (payload.specification !== undefined) {
      itemPatch.specification = payload.specification.trim() || "-";
    }
    if (nextUnit !== undefined) itemPatch.unit = nextUnit;

    await db
      .update(items)
      .set(itemPatch)
      .where(eq(items.id, existingRow.itemId));

    // Update incoming line item
    await db
      .update(incomingItems)
      .set({
        quantity: qty,
        unitPrice: price,
        totalPrice: qty * price,
      })
      .where(eq(incomingItems.id, payload.incomingItemId));

    // Update parent receipt document if patched
    if (hasReceiptPatch) {
      const nextReceiptDate = payload.receiptDate?.trim()
        ? new Date(`${payload.receiptDate.trim()}T08:00:00.000Z`)
        : receipt.receiptDate;
      const nextInvoiceDate = payload.invoiceDate?.trim()
        ? new Date(`${payload.invoiceDate.trim()}T08:00:00.000Z`)
        : payload.receiptDate?.trim()
          ? nextReceiptDate
          : receipt.invoiceDate;
      const nextBastDate = payload.bastDate?.trim()
        ? new Date(`${payload.bastDate.trim()}T08:00:00.000Z`)
        : payload.receiptDate?.trim()
          ? nextReceiptDate
          : receipt.bastDate;

      await db
        .update(incomingReceipts)
        .set({
          receiptDate: nextReceiptDate,
          vendorId: payload.vendorId?.trim() || receipt.vendorId,
          invoiceNo:
            payload.invoiceNo !== undefined
              ? payload.invoiceNo.trim()
              : receipt.invoiceNo,
          invoiceDate: nextInvoiceDate,
          bastNo:
            payload.bastNo !== undefined
              ? payload.bastNo.trim() || "-"
              : receipt.bastNo,
          bastDate: nextBastDate,
          orderNo:
            payload.orderNo !== undefined
              ? payload.orderNo.trim() || null
              : receipt.orderNo,
          orderDate:
            payload.orderDate !== undefined
              ? payload.orderDate.trim()
                ? new Date(`${payload.orderDate.trim()}T08:00:00.000Z`)
                : null
              : receipt.orderDate,
          notes:
            payload.notes !== undefined
              ? payload.notes.trim() || null
              : receipt.notes,
        })
        .where(eq(incomingReceipts.id, existingRow.receiptId));
    }

    revalidateAll();
    revalidatePath("/input");
    return {
      success: true,
      message: "Data baris penerimaan dan 6 laporan berhasil diperbarui!",
    };
  } catch (err) {
    console.error("updateIncomingItemRowAction error:", err);
    return {
      success: false,
      message: "Gagal memperbarui baris penerimaan.",
    };
  }
}

export async function deleteIncomingItemRowAction(
  incomingItemId: string
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    await db
      .delete(incomingItems)
      .where(eq(incomingItems.id, incomingItemId));
    revalidateAll();
    return {
      success: true,
      message: "Baris barang penerimaan berhasil dihapus.",
    };
  } catch (err) {
    console.error("deleteIncomingItemRowAction error:", err);
    return {
      success: false,
      message: "Gagal menghapus baris penerimaan.",
    };
  }
}

// ============================================================================
// 3. CRUD DOKUMEN SPPB PENGELUARAN (BUKU PENGELUARAN)
// ============================================================================

export interface UpdateShipmentHeaderPayload {
  shipmentId: string;
  shipmentDate: string;
  sppbNo: string;
  sppbDate: string;
  workUnitId: string;
  deliveryDate: string;
  recipientName?: string;
  notes?: string;
}

export async function updateShipmentHeaderAction(
  payload: UpdateShipmentHeaderPayload
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    const effectiveSppbDate = payload.sppbDate?.trim() || payload.shipmentDate;
    const effectiveDeliveryDate =
      payload.deliveryDate?.trim() || payload.shipmentDate;
    await db
      .update(outgoingShipments)
      .set({
        shipmentDate: new Date(`${payload.shipmentDate}T08:00:00.000Z`),
        sppbNo: payload.sppbNo.trim(),
        sppbDate: new Date(`${effectiveSppbDate}T08:00:00.000Z`),
        workUnitId: payload.workUnitId,
        deliveryDate: new Date(`${effectiveDeliveryDate}T08:00:00.000Z`),
        recipientName: payload.recipientName?.trim() || null,
        notes: payload.notes?.trim() || null,
      })
      .where(eq(outgoingShipments.id, payload.shipmentId));

    revalidateAll();
    return {
      success: true,
      message: "Dokumen SPPB Pengeluaran berhasil diperbarui!",
    };
  } catch (err) {
    console.error("updateShipmentHeaderAction error:", err);
    return {
      success: false,
      message: "Gagal memperbarui dokumen SPPB.",
    };
  }
}

export async function deleteOutgoingShipmentAction(
  shipmentId: string
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    await db
      .delete(outgoingItems)
      .where(eq(outgoingItems.shipmentId, shipmentId));
    await db
      .delete(outgoingShipments)
      .where(eq(outgoingShipments.id, shipmentId));
    revalidateAll();
    return {
      success: true,
      message: "Dokumen SPPB Pengeluaran berhasil dihapus.",
    };
  } catch (err) {
    console.error("deleteOutgoingShipmentAction error:", err);
    return {
      success: false,
      message: "Gagal menghapus dokumen SPPB.",
    };
  }
}

// ============================================================================
// 4. CRUD DATA MASTER: REKANAN / VENDOR & UNIT KERJA
// ============================================================================

export async function saveVendorAction(payload: {
  id?: string;
  name: string;
  address?: string;
  phone?: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    const name = payload.name?.trim();
    if (!name) {
      return { success: false, message: "Nama rekanan/CV wajib diisi." };
    }

    if (payload.id) {
      await db
        .update(vendors)
        .set({
          name,
          address: payload.address?.trim() || "Palembang",
          phone: payload.phone?.trim() || "-",
        })
        .where(eq(vendors.id, payload.id));
      revalidateAll();
      return {
        success: true,
        message: `Data rekanan "${name}" berhasil diperbarui!`,
      };
    } else {
      await db.insert(vendors).values({
        id: `vendor-${Date.now()}`,
        name,
        address: payload.address?.trim() || "Palembang",
        phone: payload.phone?.trim() || "-",
      });
      revalidateAll();
      return {
        success: true,
        message: `Rekanan baru "${name}" berhasil ditambahkan!`,
      };
    }
  } catch (err) {
    console.error("saveVendorAction error:", err);
    return { success: false, message: "Gagal menyimpan data rekanan." };
  }
}

export async function deleteVendorAction(
  vendorId: string
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    const used = await db
      .select()
      .from(incomingReceipts)
      .where(eq(incomingReceipts.vendorId, vendorId));
    if (used.length > 0) {
      return {
        success: false,
        message:
          "Rekanan ini tidak bisa dihapus karena sedang digunakan pada Faktur Penerimaan.",
      };
    }
    await db.delete(vendors).where(eq(vendors.id, vendorId));
    revalidateAll();
    return { success: true, message: "Rekanan berhasil dihapus." };
  } catch (err) {
    console.error("deleteVendorAction error:", err);
    return { success: false, message: "Gagal menghapus rekanan." };
  }
}

export async function saveWorkUnitAction(payload: {
  id?: string;
  name: string;
  fullName: string;
  alias: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    const name = payload.name?.trim();
    const fullName = payload.fullName?.trim() || name;
    const alias = payload.alias?.trim().toUpperCase();
    if (!name || !alias) {
      return {
        success: false,
        message: "Nama unit kerja dan singkatan (alias) wajib diisi.",
      };
    }

    if (payload.id) {
      await db
        .update(workUnits)
        .set({ name, fullName, alias })
        .where(eq(workUnits.id, payload.id));
      revalidateAll();
      return {
        success: true,
        message: `Unit Kerja "${name}" berhasil diperbarui!`,
      };
    } else {
      const existing = await db.select().from(workUnits);
      await db.insert(workUnits).values({
        id: `unit-${Date.now()}`,
        name,
        fullName,
        alias,
        sortOrder: existing.length + 1,
      });
      revalidateAll();
      return {
        success: true,
        message: `Unit Kerja baru "${name}" berhasil ditambahkan!`,
      };
    }
  } catch (err) {
    console.error("saveWorkUnitAction error:", err);
    return { success: false, message: "Gagal menyimpan unit kerja." };
  }
}

export async function deleteWorkUnitAction(
  unitId: string
): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();
    const used = await db
      .select()
      .from(outgoingShipments)
      .where(eq(outgoingShipments.workUnitId, unitId));
    if (used.length > 0) {
      return {
        success: false,
        message:
          "Unit Kerja ini sedang digunakan pada dokumen SPPB. Hapus atau ubah SPPB terkait terlebih dahulu.",
      };
    }
    await db.delete(workUnits).where(eq(workUnits.id, unitId));
    revalidateAll();
    return { success: true, message: "Unit Kerja berhasil dihapus." };
  } catch (err) {
    console.error("deleteWorkUnitAction error:", err);
    return { success: false, message: "Gagal menghapus unit kerja." };
  }
}

// ============================================================================
// 6. KATEGORI / JENIS PERSEDIAAN UNIVERSAL
// ============================================================================

export async function saveInventoryCategoryAction(payload: {
  name: string;
  code: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    await requireAuthenticatedUser();
    await ensureDbReady();

    const name = payload.name?.trim();
    const code = payload.code
      ?.trim()
      .toUpperCase()
      .replace(/\s+/g, "-");

    if (!name) {
      return {
        success: false,
        message: "Nama jenis / kategori persediaan wajib diisi.",
      };
    }
    if (name.length > 120) {
      return {
        success: false,
        message: "Nama jenis / kategori maksimal 120 karakter.",
      };
    }
    if (!code) {
      return {
        success: false,
        message: "Kode singkat kategori wajib diisi (contoh: BPH, ATK, ALE).",
      };
    }
    if (code.length > 20) {
      return {
        success: false,
        message: "Kode singkat kategori maksimal 20 karakter.",
      };
    }

    const existing = await db
      .select()
      .from(categories)
      .where(eq(categories.id, INITIAL_CATEGORY.id));

    if (existing[0]) {
      await db
        .update(categories)
        .set({ name, code })
        .where(eq(categories.id, INITIAL_CATEGORY.id));
    } else {
      await db.insert(categories).values({
        id: INITIAL_CATEGORY.id,
        code,
        name,
      });
    }

    revalidateAll();
    revalidatePath("/input");
    revalidatePath("/pengaturan");

    return {
      success: true,
      message: `Jenis persediaan diperbarui menjadi "${name}" (${code}).`,
    };
  } catch (err) {
    console.error("saveInventoryCategoryAction error:", err);
    return {
      success: false,
      message: "Gagal menyimpan jenis / kategori persediaan.",
    };
  }
}

