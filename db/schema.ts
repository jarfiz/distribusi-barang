import {
  pgTable,
  text,
  integer,
  doublePrecision,
  timestamp,
  boolean,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const categories = pgTable("categories", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
});

export const items = pgTable("items", {
  id: text("id").primaryKey(),
  categoryId: text("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  specification: text("specification"),
  manufactureYear: integer("manufacture_year").default(2026).notNull(),
  unit: text("unit").notNull(),
  defaultPrice: doublePrecision("default_price").default(0).notNull(),
  minimumStock: integer("minimum_stock").default(2).notNull(),
  sortOrder: integer("sort_order").default(999).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const vendors = pgTable("vendors", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address"),
  phone: text("phone"),
});

export const workUnits = pgTable("work_units", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  fullName: text("full_name").notNull(),
  alias: text("alias").notNull().unique(),
  sortOrder: integer("sort_order").default(1).notNull(),
});

export const incomingReceipts = pgTable("incoming_receipts", {
  id: text("id").primaryKey(),
  receiptDate: timestamp("receipt_date").notNull(),
  vendorId: text("vendor_id")
    .notNull()
    .references(() => vendors.id, { onDelete: "restrict" }),
  invoiceNo: text("invoice_no").notNull(),
  invoiceDate: timestamp("invoice_date").notNull(),
  bastNo: text("bast_no").notNull(),
  bastDate: timestamp("bast_date").notNull(),
  orderNo: text("order_no"),
  orderDate: timestamp("order_date"),
  semester: integer("semester").default(1).notNull(),
  budgetYear: integer("budget_year").default(2026).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const incomingItems = pgTable("incoming_items", {
  id: text("id").primaryKey(),
  receiptId: text("receipt_id")
    .notNull()
    .references(() => incomingReceipts.id, { onDelete: "cascade" }),
  itemId: text("item_id")
    .notNull()
    .references(() => items.id, { onDelete: "restrict" }),
  quantity: integer("quantity").notNull(),
  unitPrice: doublePrecision("unit_price").notNull(),
  totalPrice: doublePrecision("total_price").notNull(),
});

export const outgoingShipments = pgTable("outgoing_shipments", {
  id: text("id").primaryKey(),
  shipmentDate: timestamp("shipment_date").notNull(),
  sppbNo: text("sppb_no").notNull(),
  sppbDate: timestamp("sppb_date").notNull(),
  workUnitId: text("work_unit_id")
    .notNull()
    .references(() => workUnits.id, { onDelete: "restrict" }),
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
  shipmentId: text("shipment_id")
    .notNull()
    .references(() => outgoingShipments.id, { onDelete: "cascade" }),
  itemId: text("item_id")
    .notNull()
    .references(() => items.id, { onDelete: "restrict" }),
  quantity: integer("quantity").notNull(),
  unitPrice: doublePrecision("unit_price").notNull(),
  totalPrice: doublePrecision("total_price").notNull(),
});

// Relations
export const categoriesRelations = relations(categories, ({ many }) => ({
  items: many(items),
}));

export const itemsRelations = relations(items, ({ one, many }) => ({
  category: one(categories, {
    fields: [items.categoryId],
    references: [categories.id],
  }),
  incomingItems: many(incomingItems),
  outgoingItems: many(outgoingItems),
}));

export const vendorsRelations = relations(vendors, ({ many }) => ({
  incomingReceipts: many(incomingReceipts),
}));

export const workUnitsRelations = relations(workUnits, ({ many }) => ({
  outgoingShipments: many(outgoingShipments),
}));

export const incomingReceiptsRelations = relations(
  incomingReceipts,
  ({ one, many }) => ({
    vendor: one(vendors, {
      fields: [incomingReceipts.vendorId],
      references: [vendors.id],
    }),
    items: many(incomingItems),
  })
);

export const incomingItemsRelations = relations(incomingItems, ({ one }) => ({
  receipt: one(incomingReceipts, {
    fields: [incomingItems.receiptId],
    references: [incomingReceipts.id],
  }),
  item: one(items, {
    fields: [incomingItems.itemId],
    references: [items.id],
  }),
}));

export const outgoingShipmentsRelations = relations(
  outgoingShipments,
  ({ one, many }) => ({
    workUnit: one(workUnits, {
      fields: [outgoingShipments.workUnitId],
      references: [workUnits.id],
    }),
    items: many(outgoingItems),
  })
);

export const outgoingItemsRelations = relations(outgoingItems, ({ one }) => ({
  shipment: one(outgoingShipments, {
    fields: [outgoingItems.shipmentId],
    references: [outgoingShipments.id],
  }),
  item: one(items, {
    fields: [outgoingItems.itemId],
    references: [items.id],
  }),
}));

// ============================================================================
// BETTER AUTH TABLES (user, session, account, verification)
// ============================================================================

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));


