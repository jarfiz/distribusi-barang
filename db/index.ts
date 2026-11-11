import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import postgres from "postgres";
import { PGlite } from "@electric-sql/pglite";
import { sql, count } from "drizzle-orm";
import * as schema from "./schema";
import {
  INITIAL_CATEGORY,
  INITIAL_ITEMS,
  INITIAL_VENDOR,
  INITIAL_WORK_UNITS,
} from "./seed-data";

type DrizzleDb = ReturnType<typeof drizzlePostgres<typeof schema>>;

const globalForDb = globalThis as unknown as {
  dbInstance?: DrizzleDb;
  initPromise?: Promise<void>;
};

export function isUsingNeonOrExternalPostgres(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(
    url &&
      (url.startsWith("postgres://") || url.startsWith("postgresql://")) &&
      !url.includes("ep-cool-darkness-123456")
  );
}

function createDbInstance(): DrizzleDb {
  if (isUsingNeonOrExternalPostgres()) {
    const client = postgres(process.env.DATABASE_URL!.trim(), {
      prepare: false,
      max: 10,
      onnotice: () => {},
    });
    return drizzlePostgres(client, { schema });
  }

  const pglite = new PGlite("./.pgdata");
  return drizzlePglite(pglite, { schema }) as unknown as DrizzleDb;
}

export const db: DrizzleDb =
  globalForDb.dbInstance ?? (globalForDb.dbInstance = createDbInstance());

const BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  specification TEXT,
  manufacture_year INTEGER NOT NULL DEFAULT 2026,
  unit TEXT NOT NULL,
  default_price DOUBLE PRECISION NOT NULL DEFAULT 0,
  minimum_stock INTEGER NOT NULL DEFAULT 2,
  sort_order INTEGER NOT NULL DEFAULT 999,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vendors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  phone TEXT
);

CREATE TABLE IF NOT EXISTS work_units (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  alias TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS incoming_receipts (
  id TEXT PRIMARY KEY,
  receipt_date TIMESTAMP NOT NULL,
  vendor_id TEXT NOT NULL REFERENCES vendors(id) ON DELETE RESTRICT,
  invoice_no TEXT NOT NULL,
  invoice_date TIMESTAMP NOT NULL,
  bast_no TEXT NOT NULL,
  bast_date TIMESTAMP NOT NULL,
  order_no TEXT,
  order_date TIMESTAMP,
  semester INTEGER NOT NULL DEFAULT 1,
  budget_year INTEGER NOT NULL DEFAULT 2026,
  notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incoming_items (
  id TEXT PRIMARY KEY,
  receipt_id TEXT NOT NULL REFERENCES incoming_receipts(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL,
  unit_price DOUBLE PRECISION NOT NULL,
  total_price DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS outgoing_shipments (
  id TEXT PRIMARY KEY,
  shipment_date TIMESTAMP NOT NULL,
  sppb_no TEXT NOT NULL,
  sppb_date TIMESTAMP NOT NULL,
  work_unit_id TEXT NOT NULL REFERENCES work_units(id) ON DELETE RESTRICT,
  delivery_date TIMESTAMP NOT NULL,
  quarter INTEGER NOT NULL DEFAULT 1,
  semester INTEGER NOT NULL DEFAULT 1,
  budget_year INTEGER NOT NULL DEFAULT 2026,
  recipient_name TEXT,
  notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS outgoing_items (
  id TEXT PRIMARY KEY,
  shipment_id TEXT NOT NULL REFERENCES outgoing_shipments(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL,
  unit_price DOUBLE PRECISION NOT NULL,
  total_price DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS "user" (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  image TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "session" (
  id TEXT PRIMARY KEY,
  expires_at TIMESTAMP NOT NULL,
  token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  ip_address TEXT,
  user_agent TEXT,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "account" (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  access_token TEXT,
  refresh_token TEXT,
  id_token TEXT,
  access_token_expires_at TIMESTAMP,
  refresh_token_expires_at TIMESTAMP,
  scope TEXT,
  password TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "verification" (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  value TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
`;

export async function seedDatabase(forceReset = false): Promise<void> {
  if (!forceReset) {
    try {
      const [existing, _authCheck] = await Promise.all([
        db.select({ value: count() }).from(schema.categories),
        db.select({ value: count() }).from(schema.user),
      ]);
      if ((existing[0]?.value ?? 0) > 0 && _authCheck !== undefined) {
        return;
      }
    } catch {
      // Table does not exist yet; proceed to bootstrap DDL below
    }
  }

  // Run statements sequentially for compatibility with both postgres-js and pglite
  const statements = BOOTSTRAP_SQL.split(";")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const stmt of statements) {
    await db.execute(sql.raw(stmt));
  }

  if (forceReset) {
    await db.delete(schema.outgoingItems);
    await db.delete(schema.outgoingShipments);
    await db.delete(schema.incomingItems);
    await db.delete(schema.incomingReceipts);
    await db.delete(schema.items);
    await db.delete(schema.workUnits);
    await db.delete(schema.vendors);
    await db.delete(schema.categories);
  } else {
    const existing = await db
      .select({ value: count() })
      .from(schema.categories);
    if ((existing[0]?.value ?? 0) > 0) {
      return;
    }
  }

  // 1. Insert Category
  await db
    .insert(schema.categories)
    .values(INITIAL_CATEGORY)
    .onConflictDoNothing();

  // 2. Insert Vendor
  await db.insert(schema.vendors).values(INITIAL_VENDOR).onConflictDoNothing();

  // 3. Insert Work Units
  for (const unit of INITIAL_WORK_UNITS) {
    await db.insert(schema.workUnits).values(unit).onConflictDoNothing();
  }

  // 4. Insert 18 Real Items
  for (const item of INITIAL_ITEMS) {
    await db
      .insert(schema.items)
      .values({
        id: item.id,
        categoryId: INITIAL_CATEGORY.id,
        name: item.name,
        specification: item.specification,
        manufactureYear: item.manufactureYear,
        unit: item.unit,
        defaultPrice: item.unitPrice,
        minimumStock: 2,
        sortOrder: item.sortOrder,
      })
      .onConflictDoNothing();
  }

  // 5. Insert Incoming Receipt from CV. Sativa Jaya (12-03-2026)
  const receiptId = "receipt-sativa-2026-01";
  await db
    .insert(schema.incomingReceipts)
    .values({
      id: receiptId,
      receiptDate: new Date("2026-03-12T08:00:00.000Z"),
      vendorId: INITIAL_VENDOR.id,
      invoiceNo: "08/SJ/III/2026",
      invoiceDate: new Date("2026-03-12T08:00:00.000Z"),
      bastNo: "61/BA/STP/BRIDA/2026",
      bastDate: new Date("2026-03-12T08:00:00.000Z"),
      orderNo: "59/PES/BRIDA/2026",
      orderDate: new Date("2026-03-10T08:00:00.000Z"),
      semester: 1,
      budgetYear: 2026,
      notes: "Pengadaan Komponen Alat Listrik dan Elektronik Semester I 2026",
    })
    .onConflictDoNothing();

  for (const item of INITIAL_ITEMS) {
    await db
      .insert(schema.incomingItems)
      .values({
        id: `inc-${item.id}`,
        receiptId,
        itemId: item.id,
        quantity: item.incomingQty,
        unitPrice: item.unitPrice,
        totalPrice: item.incomingQty * item.unitPrice,
      })
      .onConflictDoNothing();
  }

  // 6. Insert 3 Outgoing Shipments (16-03-2026, Penyerahan 17-03-2026)
  const shipments = [
    {
      id: "ship-brida-2026-01",
      sppbNo: "000.2.3.1/01/SPPB/BRIDA.I.3/2026",
      workUnitId: "unit-brida",
      recipientName: "Subbagian Umum & Kepegawaian BRIDA",
      notes: "Penyaluran Komponen ALE ke BRIDA Provinsi Sumsel",
      getQty: (i: (typeof INITIAL_ITEMS)[number]) => i.outBrida,
    },
    {
      id: "ship-sstp-2026-01",
      sppbNo: "000.2.3.1/02/SPPB/BRIDA.I.3/2026",
      workUnitId: "unit-sstp",
      recipientName: "Pengurus Barang UPTB SSTP",
      notes: "Penyaluran Komponen ALE ke UPTB Sriwijaya Science Techno Park",
      getQty: (i: (typeof INITIAL_ITEMS)[number]) => i.outSstp,
    },
    {
      id: "ship-krs-2026-01",
      sppbNo: "000.2.3.1/03/SPPB/BRIDA.I.3/2026",
      workUnitId: "unit-krs",
      recipientName: "Pengurus Barang UPTB KRS",
      notes: "Penyaluran Komponen ALE ke UPTB Kebun Raya Sriwijaya",
      getQty: (i: (typeof INITIAL_ITEMS)[number]) => i.outKrs,
    },
  ];

  for (const ship of shipments) {
    await db
      .insert(schema.outgoingShipments)
      .values({
        id: ship.id,
        shipmentDate: new Date("2026-03-16T08:00:00.000Z"),
        sppbNo: ship.sppbNo,
        sppbDate: new Date("2026-03-16T08:00:00.000Z"),
        workUnitId: ship.workUnitId,
        deliveryDate: new Date("2026-03-17T08:00:00.000Z"),
        quarter: 1,
        semester: 1,
        budgetYear: 2026,
        recipientName: ship.recipientName,
        notes: ship.notes,
      })
      .onConflictDoNothing();

    for (const item of INITIAL_ITEMS) {
      const qty = ship.getQty(item);
      if (qty > 0) {
        await db
          .insert(schema.outgoingItems)
          .values({
            id: `out-${ship.workUnitId}-${item.id}`,
            shipmentId: ship.id,
            itemId: item.id,
            quantity: qty,
            unitPrice: item.unitPrice,
            totalPrice: qty * item.unitPrice,
          })
          .onConflictDoNothing();
      }
    }
  }
}

export async function clearSeedAndTransactionData(): Promise<void> {
  await ensureDbReady();

  // Delete all transactions and items so the workbook starts clean for official use
  await db.delete(schema.outgoingItems);
  await db.delete(schema.outgoingShipments);
  await db.delete(schema.incomingItems);
  await db.delete(schema.incomingReceipts);
  await db.delete(schema.items);

  // Keep base category, default vendor, and the 3 official BRIDA work units intact
  await db
    .insert(schema.categories)
    .values(INITIAL_CATEGORY)
    .onConflictDoNothing();

  await db.insert(schema.vendors).values(INITIAL_VENDOR).onConflictDoNothing();

  for (const unit of INITIAL_WORK_UNITS) {
    await db.insert(schema.workUnits).values(unit).onConflictDoNothing();
  }
}

export async function ensureDbReady(): Promise<void> {
  if (!globalForDb.initPromise) {
    globalForDb.initPromise = seedDatabase(false).catch((err) => {
      globalForDb.initPromise = undefined;
      throw err;
    });
  }
  await globalForDb.initPromise;
}

