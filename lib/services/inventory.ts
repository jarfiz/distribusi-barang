import { asc, eq, and } from "drizzle-orm";
import { db, ensureDbReady, isUsingNeonOrExternalPostgres } from "@/db";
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
import { INITIAL_CATEGORY } from "@/db/seed-data";

export interface ItemStockSummary {
  itemId: string;
  sortOrder: number;
  name: string;
  specification: string;
  manufactureYear: number;
  unit: string;
  unitPrice: number;
  minimumStock: number;
  incomingQty: number;
  incomingValue: number;
  qtyBrida: number;
  valBrida: number;
  qtySstp: number;
  valSstp: number;
  qtyKrs: number;
  valKrs: number;
  outgoingQty: number;
  outgoingValue: number;
  remainingQty: number;
  remainingValue: number;
}

export interface IncomingRowReport {
  id: string;
  receiptId: string;
  isFirstInReceipt: boolean;
  receiptRowSpan: number;
  no: number;
  receiptDate: Date;
  vendorName: string;
  invoiceNo: string;
  invoiceDate: Date;
  bastNo: string;
  bastDate: Date;
  orderNo: string | null;
  orderDate: Date | null;
  itemId: string;
  itemName: string;
  specification: string;
  manufactureYear: number;
  unit: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  notes: string | null;
}

export interface OutgoingShipmentGroupReport {
  shipmentId: string;
  shipmentDate: Date;
  sppbNo: string;
  sppbDate: Date;
  deliveryDate: Date;
  workUnitId: string;
  workUnitName: string;
  workUnitFullName: string;
  workUnitAlias: string;
  quarter: number;
  recipientName: string | null;
  notes: string | null;
  totalValue: number;
  totalQuantity: number;
  rows: {
    noUrut: number;
    itemId: string;
    itemName: string;
    specification: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }[];
}

export interface ItemMutationEntry {
  id: string;
  itemId: string;
  itemNo: number;
  itemName: string;
  specification: string;
  unit: string;
  date: Date;
  type: "MASUK" | "KELUAR";
  documentNo: string;
  documentLabel: string;
  counterparty: string;
  inQty: number;
  outQty: number;
  balanceQty: number;
  unitPrice: number;
  inValue: number;
  outValue: number;
  balanceValue: number;
  notes: string | null;
}

export interface ConsumableBookRow {
  no: number;
  itemId: string;
  receiptDate: Date | null;
  itemName: string;
  specification: string;
  manufactureYear: number;
  unit: string;
  incomingQty: number;
  unitPrice: number;
  incomingTotal: number;
  orderNo: string;
  orderDate: Date | null;
  bastDate: Date | null;
  bastNo: string;
  shipmentDate: Date | null;
  deliveredTo: string;
  outgoingQty: number;
  deliveryDate: Date | null;
  sppbNo: string;
  remainingQty: number;
  notes: string;
}

export interface FullInventoryReport {
  semester: number;
  budgetYear: number;
  isNeonConnected: boolean;
  category: {
    id: string;
    code: string;
    name: string;
  };
  metrics: {
    totalItemsCount: number;
    totalIncomingQty: number;
    totalIncomingValue: number;
    totalOutgoingQty: number;
    totalOutgoingValue: number;
    totalRemainingQty: number;
    totalRemainingValue: number;
    bridaValue: number;
    sstpValue: number;
    krsValue: number;
    lowStockCount: number;
  };
  stockSummaries: ItemStockSummary[];
  lowStockItems: ItemStockSummary[];
  incomingRows: IncomingRowReport[];
  outgoingGroups: OutgoingShipmentGroupReport[];
  allItemMutations: ItemMutationEntry[];
  consumableBookRows: ConsumableBookRow[];
  master: {
    vendors: (typeof vendors.$inferSelect)[];
    workUnits: (typeof workUnits.$inferSelect)[];
    receipts: (typeof incomingReceipts.$inferSelect)[];
    shipments: (typeof outgoingShipments.$inferSelect)[];
  };
}

export async function getFullInventoryReport(
  semester = 1,
  budgetYear = 2026
): Promise<FullInventoryReport> {
  await ensureDbReady();

  const [
    allCategories,
    allItems,
    allVendors,
    allUnits,
    allReceipts,
    allIncomingItems,
    allShipments,
    allOutgoingItems,
  ] = await Promise.all([
    db.select().from(categories),
    db.select().from(items).orderBy(asc(items.sortOrder), asc(items.name)),
    db.select().from(vendors).orderBy(asc(vendors.name)),
    db.select().from(workUnits).orderBy(asc(workUnits.sortOrder)),
    db
      .select()
      .from(incomingReceipts)
      .where(
        and(
          eq(incomingReceipts.semester, semester),
          eq(incomingReceipts.budgetYear, budgetYear)
        )
      )
      .orderBy(asc(incomingReceipts.receiptDate), asc(incomingReceipts.createdAt)),
    db.select().from(incomingItems),
    db
      .select()
      .from(outgoingShipments)
      .where(
        and(
          eq(outgoingShipments.semester, semester),
          eq(outgoingShipments.budgetYear, budgetYear)
        )
      )
      .orderBy(
        asc(outgoingShipments.shipmentDate),
        asc(outgoingShipments.createdAt)
      ),
    db.select().from(outgoingItems),
  ]);

  const vendorMap = new Map(allVendors.map((v) => [v.id, v]));
  const unitMap = new Map(allUnits.map((u) => [u.id, u]));
  const receiptMap = new Map(allReceipts.map((r) => [r.id, r]));
  const shipmentMap = new Map(allShipments.map((s) => [s.id, s]));
  const itemMap = new Map(allItems.map((i) => [i.id, i]));

  // Filter incoming/outgoing items to those belonging to receipts/shipments in the selected period
  const periodIncomingItems = allIncomingItems.filter((inc) =>
    receiptMap.has(inc.receiptId)
  );
  const periodOutgoingItems = allOutgoingItems.filter((out) =>
    shipmentMap.has(out.shipmentId)
  );

  // 1. Build Incoming Rows Report (Sheet 1: Terima)
  const incomingRows: IncomingRowReport[] = [];
  let globalIncNo = 1;

  for (const receipt of allReceipts) {
    const itemsInReceipt = periodIncomingItems
      .filter((i) => i.receiptId === receipt.id)
      .sort((a, b) => {
        const itemA = itemMap.get(a.itemId);
        const itemB = itemMap.get(b.itemId);
        return (itemA?.sortOrder ?? 999) - (itemB?.sortOrder ?? 999);
      });

    const vendor = vendorMap.get(receipt.vendorId);

    itemsInReceipt.forEach((inc, idx) => {
      const item = itemMap.get(inc.itemId);
      incomingRows.push({
        id: inc.id,
        receiptId: receipt.id,
        isFirstInReceipt: idx === 0,
        receiptRowSpan: itemsInReceipt.length,
        no: globalIncNo++,
        receiptDate: receipt.receiptDate,
        vendorName: vendor?.name ?? "-",
        invoiceNo: receipt.invoiceNo,
        invoiceDate: receipt.invoiceDate,
        bastNo: receipt.bastNo,
        bastDate: receipt.bastDate,
        orderNo: receipt.orderNo,
        orderDate: receipt.orderDate,
        itemId: inc.itemId,
        itemName: item?.name ?? "Barang",
        specification: item?.specification ?? "-",
        manufactureYear: item?.manufactureYear ?? budgetYear,
        unit: item?.unit ?? "Buah",
        quantity: inc.quantity,
        unitPrice: inc.unitPrice,
        totalPrice: inc.totalPrice,
        notes: receipt.notes,
      });
    });
  }

  // 2. Build Stock Summaries & Quarterly Distribution (Sheet 2: Pembagian Brg TW)
  const stockSummaries: ItemStockSummary[] = allItems.map((item, index) => {
    const itemInc = periodIncomingItems.filter((i) => i.itemId === item.id);
    const itemOut = periodOutgoingItems.filter((o) => o.itemId === item.id);

    const incomingQty = itemInc.reduce((acc, r) => acc + r.quantity, 0);
    const incomingValue = itemInc.reduce((acc, r) => acc + r.totalPrice, 0);
    const latestPrice =
      itemInc[itemInc.length - 1]?.unitPrice ?? item.defaultPrice ?? 0;

    let qtyBrida = 0;
    let valBrida = 0;
    let qtySstp = 0;
    let valSstp = 0;
    let qtyKrs = 0;
    let valKrs = 0;

    for (const out of itemOut) {
      const ship = shipmentMap.get(out.shipmentId);
      const unit = ship ? unitMap.get(ship.workUnitId) : undefined;
      const alias = unit?.alias ?? "BRIDA";
      if (alias === "BRIDA") {
        qtyBrida += out.quantity;
        valBrida += out.totalPrice;
      } else if (alias === "SSTP") {
        qtySstp += out.quantity;
        valSstp += out.totalPrice;
      } else if (alias === "KRS") {
        qtyKrs += out.quantity;
        valKrs += out.totalPrice;
      }
    }

    const outgoingQty = itemOut.reduce((acc, r) => acc + r.quantity, 0);
    const outgoingValue = itemOut.reduce((acc, r) => acc + r.totalPrice, 0);
    const remainingQty = incomingQty - outgoingQty;
    const remainingValue = incomingValue - outgoingValue;

    return {
      itemId: item.id,
      sortOrder: index + 1,
      name: item.name,
      specification: item.specification ?? "-",
      manufactureYear: item.manufactureYear,
      unit: item.unit,
      unitPrice: latestPrice,
      minimumStock: item.minimumStock,
      incomingQty,
      incomingValue,
      qtyBrida,
      valBrida,
      qtySstp,
      valSstp,
      qtyKrs,
      valKrs,
      outgoingQty,
      outgoingValue,
      remainingQty,
      remainingValue,
    };
  });

  // 3. Build Outgoing Shipments Group Report (Sheet 3: Pengeluaran 1 & 3)
  const outgoingGroups: OutgoingShipmentGroupReport[] = allShipments.map(
    (ship) => {
      const unit = unitMap.get(ship.workUnitId);
      const outMapByItem = new Map<
        string,
        { qty: number; unitPrice: number; totalPrice: number }
      >();

      for (const out of periodOutgoingItems) {
        if (out.shipmentId === ship.id) {
          const prev = outMapByItem.get(out.itemId);
          outMapByItem.set(out.itemId, {
            qty: (prev?.qty ?? 0) + out.quantity,
            unitPrice: out.unitPrice,
            totalPrice: (prev?.totalPrice ?? 0) + out.totalPrice,
          });
        }
      }

      // Mirror the official BRIDA Excel sheet: list all 18 items in order (or items in this shipment)
      const rows = allItems.map((item, idx) => {
        const entry = outMapByItem.get(item.id);
        const qty = entry?.qty ?? 0;
        const unitPrice = entry?.unitPrice ?? item.defaultPrice;
        const totalPrice = entry?.totalPrice ?? 0;
        return {
          noUrut: idx + 1,
          itemId: item.id,
          itemName: item.name,
          specification: item.specification ?? "-",
          unit: item.unit,
          quantity: qty,
          unitPrice,
          totalPrice,
        };
      });

      const totalValue = rows.reduce((sum, r) => sum + r.totalPrice, 0);
      const totalQuantity = rows.reduce((sum, r) => sum + r.quantity, 0);

      return {
        shipmentId: ship.id,
        shipmentDate: ship.shipmentDate,
        sppbNo: ship.sppbNo,
        sppbDate: ship.sppbDate,
        deliveryDate: ship.deliveryDate,
        workUnitId: ship.workUnitId,
        workUnitName: unit?.name ?? "-",
        workUnitFullName: unit?.fullName ?? unit?.name ?? "-",
        workUnitAlias: unit?.alias ?? "BRIDA",
        quarter: ship.quarter,
        recipientName: ship.recipientName,
        notes: ship.notes,
        totalValue,
        totalQuantity,
        rows,
      };
    }
  );

  // 4. Build Item Mutations (Sheet 4: Kartu Brg & Sheet 5: Kartu Sedia Brg)
  const allItemMutations: ItemMutationEntry[] = [];

  allItems.forEach((item, idx) => {
    const itemNo = idx + 1;
    const rawEvents: {
      id: string;
      date: Date;
      type: "MASUK" | "KELUAR";
      documentNo: string;
      documentLabel: string;
      counterparty: string;
      qty: number;
      unitPrice: number;
      totalPrice: number;
      notes: string | null;
    }[] = [];

    for (const inc of periodIncomingItems) {
      if (inc.itemId !== item.id) continue;
      const receipt = receiptMap.get(inc.receiptId);
      if (!receipt) continue;
      const vendor = vendorMap.get(receipt.vendorId);
      rawEvents.push({
        id: inc.id,
        date: receipt.receiptDate,
        type: "MASUK",
        documentNo: receipt.bastNo,
        documentLabel: receipt.orderNo
          ? `Surat Pesanan No: ${receipt.orderNo} / BAST: ${receipt.bastNo}`
          : `BAST No: ${receipt.bastNo}`,
        counterparty: vendor?.name ?? "Rekanan",
        qty: inc.quantity,
        unitPrice: inc.unitPrice,
        totalPrice: inc.totalPrice,
        notes: receipt.notes,
      });
    }

    // Group outgoing by deliveryDate across units (just like Sheet 'Kartu Brg' in the original Excel where 17-03-2026 shows total keluar for that item, while also keeping unit details in notes)
    const outByDate = new Map<
      string,
      {
        id: string;
        date: Date;
        sppbNos: string[];
        units: string[];
        qty: number;
        unitPrice: number;
        totalPrice: number;
      }
    >();

    for (const out of periodOutgoingItems) {
      if (out.itemId !== item.id || out.quantity <= 0) continue;
      const ship = shipmentMap.get(out.shipmentId);
      if (!ship) continue;
      const unit = unitMap.get(ship.workUnitId);
      const dateKey = ship.deliveryDate.toISOString().slice(0, 10);
      const existing = outByDate.get(dateKey);

      if (existing) {
        existing.qty += out.quantity;
        existing.totalPrice += out.totalPrice;
        if (!existing.sppbNos.includes(ship.sppbNo)) {
          existing.sppbNos.push(ship.sppbNo);
        }
        if (unit && !existing.units.includes(unit.name)) {
          existing.units.push(`${unit.alias} (${out.quantity})`);
        }
      } else {
        outByDate.set(dateKey, {
          id: out.id,
          date: ship.deliveryDate,
          sppbNos: [ship.sppbNo],
          units: unit ? [`${unit.alias} (${out.quantity})`] : [],
          qty: out.quantity,
          unitPrice: out.unitPrice,
          totalPrice: out.totalPrice,
        });
      }
    }

    for (const groupedOut of outByDate.values()) {
      rawEvents.push({
        id: groupedOut.id,
        date: groupedOut.date,
        type: "KELUAR",
        documentNo: groupedOut.sppbNos.join(", "),
        documentLabel: `SPPB: ${groupedOut.sppbNos[0]}`,
        counterparty: groupedOut.units.join(", "),
        qty: groupedOut.qty,
        unitPrice: groupedOut.unitPrice,
        totalPrice: groupedOut.totalPrice,
        notes: groupedOut.units.join(", "),
      });
    }

    rawEvents.sort((a, b) => {
      const diff = a.date.getTime() - b.date.getTime();
      if (diff !== 0) return diff;
      return a.type === "MASUK" ? -1 : 1;
    });

    let runningQty = 0;
    let runningVal = 0;

    for (const ev of rawEvents) {
      if (ev.type === "MASUK") {
        runningQty += ev.qty;
        runningVal += ev.totalPrice;
      } else {
        runningQty -= ev.qty;
        runningVal -= ev.totalPrice;
      }

      allItemMutations.push({
        id: ev.id,
        itemId: item.id,
        itemNo,
        itemName: item.name,
        specification: item.specification ?? "-",
        unit: item.unit,
        date: ev.date,
        type: ev.type,
        documentNo: ev.documentNo,
        documentLabel: ev.documentLabel,
        counterparty: ev.counterparty,
        inQty: ev.type === "MASUK" ? ev.qty : 0,
        outQty: ev.type === "KELUAR" ? ev.qty : 0,
        balanceQty: runningQty,
        unitPrice: ev.unitPrice,
        inValue: ev.type === "MASUK" ? ev.totalPrice : 0,
        outValue: ev.type === "KELUAR" ? ev.totalPrice : 0,
        balanceValue: runningVal,
        notes: ev.notes,
      });
    }
  });

  // 5. Build Consumable Goods Book (Sheet 6: Bk Brg Pk Hbs)
  const firstReceipt = allReceipts[allReceipts.length - 1] ?? allReceipts[0];
  const firstShipment =
    allShipments[allShipments.length - 1] ?? allShipments[0];

  const consumableBookRows: ConsumableBookRow[] = stockSummaries.map(
    (summary, idx) => {
      const unitBreakdown: string[] = [];
      if (summary.qtyBrida > 0) unitBreakdown.push(`BRIDA (${summary.qtyBrida})`);
      if (summary.qtySstp > 0) unitBreakdown.push(`SSTP (${summary.qtySstp})`);
      if (summary.qtyKrs > 0) unitBreakdown.push(`KRS (${summary.qtyKrs})`);

      return {
        no: idx + 1,
        itemId: summary.itemId,
        receiptDate: firstReceipt?.receiptDate ?? null,
        itemName: summary.name,
        specification: summary.specification,
        manufactureYear: summary.manufactureYear,
        unit: summary.unit,
        incomingQty: summary.incomingQty,
        unitPrice: summary.unitPrice,
        incomingTotal: summary.incomingValue,
        orderNo: firstReceipt?.orderNo ?? "59/PES/BRIDA/2026",
        orderDate: firstReceipt?.orderDate ?? null,
        bastDate: firstReceipt?.bastDate ?? null,
        bastNo: firstReceipt?.bastNo ?? "61/BA/STP/BRIDA/2026",
        shipmentDate: firstShipment?.shipmentDate ?? null,
        deliveredTo:
          unitBreakdown.length > 0
            ? unitBreakdown.join(", ")
            : "Lihat di buku pengeluaran barang",
        outgoingQty: summary.outgoingQty,
        deliveryDate: firstShipment?.deliveryDate ?? null,
        sppbNo:
          firstShipment?.sppbNo ?? "Lihat di buku surat perintah pengeluaran barang",
        remainingQty: summary.remainingQty,
        notes:
          summary.remainingQty === 0
            ? "Habis Tersalurkan"
            : `Sisa ${summary.remainingQty} ${summary.unit}`,
      };
    }
  );

  // 6. Aggregate Metrics
  const totalIncomingQty = stockSummaries.reduce(
    (s, i) => s + i.incomingQty,
    0
  );
  const totalIncomingValue = stockSummaries.reduce(
    (s, i) => s + i.incomingValue,
    0
  );
  const totalOutgoingQty = stockSummaries.reduce(
    (s, i) => s + i.outgoingQty,
    0
  );
  const totalOutgoingValue = stockSummaries.reduce(
    (s, i) => s + i.outgoingValue,
    0
  );
  const totalRemainingQty = stockSummaries.reduce(
    (s, i) => s + i.remainingQty,
    0
  );
  const totalRemainingValue = stockSummaries.reduce(
    (s, i) => s + i.remainingValue,
    0
  );
  const bridaValue = stockSummaries.reduce((s, i) => s + i.valBrida, 0);
  const sstpValue = stockSummaries.reduce((s, i) => s + i.valSstp, 0);
  const krsValue = stockSummaries.reduce((s, i) => s + i.valKrs, 0);

  const lowStockItems = stockSummaries.filter(
    (i) => i.remainingQty <= i.minimumStock
  );

  const activeCategory =
    allCategories.find((c) => c.id === INITIAL_CATEGORY.id) ??
    allCategories[0] ??
    INITIAL_CATEGORY;

  return {
    semester,
    budgetYear,
    isNeonConnected: isUsingNeonOrExternalPostgres(),
    category: {
      id: activeCategory.id,
      code: activeCategory.code,
      name: activeCategory.name,
    },
    metrics: {
      totalItemsCount: stockSummaries.length,
      totalIncomingQty,
      totalIncomingValue,
      totalOutgoingQty,
      totalOutgoingValue,
      totalRemainingQty,
      totalRemainingValue,
      bridaValue,
      sstpValue,
      krsValue,
      lowStockCount: lowStockItems.length,
    },
    stockSummaries,
    lowStockItems,
    incomingRows,
    outgoingGroups,
    allItemMutations,
    consumableBookRows,
    master: {
      vendors: allVendors,
      workUnits: allUnits,
      receipts: allReceipts,
      shipments: allShipments,
    },
  };
}

