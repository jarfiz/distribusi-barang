CREATE TABLE "categories" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "categories_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "incoming_items" (
	"id" text PRIMARY KEY NOT NULL,
	"receipt_id" text NOT NULL,
	"item_id" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price" double precision NOT NULL,
	"total_price" double precision NOT NULL
);
--> statement-breakpoint
CREATE TABLE "incoming_receipts" (
	"id" text PRIMARY KEY NOT NULL,
	"receipt_date" timestamp NOT NULL,
	"vendor_id" text NOT NULL,
	"invoice_no" text NOT NULL,
	"invoice_date" timestamp NOT NULL,
	"bast_no" text NOT NULL,
	"bast_date" timestamp NOT NULL,
	"order_no" text,
	"order_date" timestamp,
	"semester" integer DEFAULT 1 NOT NULL,
	"budget_year" integer DEFAULT 2026 NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" text PRIMARY KEY NOT NULL,
	"category_id" text NOT NULL,
	"name" text NOT NULL,
	"specification" text,
	"manufacture_year" integer DEFAULT 2026 NOT NULL,
	"unit" text NOT NULL,
	"default_price" double precision DEFAULT 0 NOT NULL,
	"minimum_stock" integer DEFAULT 2 NOT NULL,
	"sort_order" integer DEFAULT 999 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outgoing_items" (
	"id" text PRIMARY KEY NOT NULL,
	"shipment_id" text NOT NULL,
	"item_id" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price" double precision NOT NULL,
	"total_price" double precision NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outgoing_shipments" (
	"id" text PRIMARY KEY NOT NULL,
	"shipment_date" timestamp NOT NULL,
	"sppb_no" text NOT NULL,
	"sppb_date" timestamp NOT NULL,
	"work_unit_id" text NOT NULL,
	"delivery_date" timestamp NOT NULL,
	"quarter" integer DEFAULT 1 NOT NULL,
	"semester" integer DEFAULT 1 NOT NULL,
	"budget_year" integer DEFAULT 2026 NOT NULL,
	"recipient_name" text,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendors" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"phone" text
);
--> statement-breakpoint
CREATE TABLE "work_units" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"full_name" text NOT NULL,
	"alias" text NOT NULL,
	"sort_order" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "work_units_alias_unique" UNIQUE("alias")
);
--> statement-breakpoint
ALTER TABLE "incoming_items" ADD CONSTRAINT "incoming_items_receipt_id_incoming_receipts_id_fk" FOREIGN KEY ("receipt_id") REFERENCES "public"."incoming_receipts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incoming_items" ADD CONSTRAINT "incoming_items_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incoming_receipts" ADD CONSTRAINT "incoming_receipts_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outgoing_items" ADD CONSTRAINT "outgoing_items_shipment_id_outgoing_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."outgoing_shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outgoing_items" ADD CONSTRAINT "outgoing_items_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outgoing_shipments" ADD CONSTRAINT "outgoing_shipments_work_unit_id_work_units_id_fk" FOREIGN KEY ("work_unit_id") REFERENCES "public"."work_units"("id") ON DELETE restrict ON UPDATE no action;