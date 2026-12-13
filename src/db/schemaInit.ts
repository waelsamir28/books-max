export const SCHEMA_INIT_SQL = `CREATE TABLE IF NOT EXISTS "activity_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"action" text NOT NULL,
	"entity" text,
	"detail" text,
	"created_at" timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "book_parts" (
	"id" serial PRIMARY KEY NOT NULL,
	"book_id" integer NOT NULL,
	"name" text NOT NULL,
	"start_page" integer DEFAULT 1,
	"end_page" integer DEFAULT 1,
	"binding" text DEFAULT 'small',
	"mode" text DEFAULT 'bw',
	"duplex" boolean DEFAULT true,
	"notes" text,
	"custom_price" numeric(10, 2),
	"file_name" text,
	"file_path" text,
	"page_count" integer DEFAULT 0,
	"sheets" integer DEFAULT 0,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "books" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"stage_id" integer NOT NULL,
	"grade_id" integer NOT NULL,
	"subject_id" integer NOT NULL,
	"teacher_id" integer NOT NULL,
	"academic_year" text DEFAULT '2025/2026',
	"solved" boolean DEFAULT false,
	"color_print" boolean DEFAULT false,
	"booklet" boolean DEFAULT false,
	"description" text,
	"print_notes" text,
	"page_count" integer DEFAULT 0,
	"cover" text,
	"thumbnail" text,
	"file_name" text,
	"file_path" text,
	"file_size" integer DEFAULT 0,
	"fixed_price" numeric(10, 2),
	"print_count" integer DEFAULT 0,
	"favorite" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "educational_stages" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0
);

CREATE TABLE IF NOT EXISTS "favorites" (
	"id" serial PRIMARY KEY NOT NULL,
	"book_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "favorites_book_id_unique" UNIQUE("book_id")
);

CREATE TABLE IF NOT EXISTS "grades" (
	"id" serial PRIMARY KEY NOT NULL,
	"stage_id" integer NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0
);

CREATE TABLE IF NOT EXISTS "inventory_transactions" (
	"id" serial PRIMARY KEY NOT NULL,
	"material_id" integer NOT NULL,
	"type" text NOT NULL,
	"qty" numeric(12, 2) NOT NULL,
	"cost" numeric(12, 2) DEFAULT '0',
	"note" text,
	"created_at" timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "materials" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" text DEFAULT 'paper',
	"unit" text DEFAULT 'unit',
	"stock" numeric(12, 2) DEFAULT '0',
	"min_stock" numeric(12, 2) DEFAULT '0',
	"unit_cost" numeric(10, 2) DEFAULT '0'
);

CREATE TABLE IF NOT EXISTS "order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"book_id" integer,
	"part_id" integer,
	"label" text NOT NULL,
	"subject" text,
	"teacher" text,
	"qty" integer DEFAULT 1,
	"sheets" integer DEFAULT 0,
	"mode" text DEFAULT 'bw',
	"binding" text DEFAULT 'small',
	"unit_price" numeric(10, 2) DEFAULT '0',
	"line_total" numeric(12, 2) DEFAULT '0'
);

CREATE TABLE IF NOT EXISTS "orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_no" text NOT NULL,
	"student_name" text,
	"status" text DEFAULT 'new',
	"subtotal" numeric(12, 2) DEFAULT '0',
	"discount_pct" numeric(6, 2) DEFAULT '0',
	"discount_amount" numeric(12, 2) DEFAULT '0',
	"total" numeric(12, 2) DEFAULT '0',
	"material_cost" numeric(12, 2) DEFAULT '0',
	"profit" numeric(12, 2) DEFAULT '0',
	"payment_status" text DEFAULT 'unpaid',
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now(),
	"confirmed_at" timestamp with time zone,
	CONSTRAINT "orders_order_no_unique" UNIQUE("order_no")
);

CREATE TABLE IF NOT EXISTS "pdf_versions" (
	"id" serial PRIMARY KEY NOT NULL,
	"book_id" integer NOT NULL,
	"version" integer DEFAULT 1,
	"file_name" text,
	"file_path" text,
	"file_size" integer DEFAULT 0,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "printing_operations" (
	"id" serial PRIMARY KEY NOT NULL,
	"book_id" integer,
	"part_id" integer,
	"label" text NOT NULL,
	"pages" integer DEFAULT 0,
	"sheets" integer DEFAULT 0,
	"mode" text DEFAULT 'bw',
	"binding" text DEFAULT 'small',
	"cost" numeric(10, 2) DEFAULT '0',
	"status" text DEFAULT 'prepared',
	"printer" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now(),
	"confirmed_at" timestamp with time zone
);

CREATE TABLE IF NOT EXISTS "sales" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"amount" numeric(12, 2) DEFAULT '0',
	"discount" numeric(12, 2) DEFAULT '0',
	"material_cost" numeric(12, 2) DEFAULT '0',
	"gross_profit" numeric(12, 2) DEFAULT '0',
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "sales_order_id_unique" UNIQUE("order_id")
);

CREATE TABLE IF NOT EXISTS "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "subjects" (
	"id" serial PRIMARY KEY NOT NULL,
	"stage_id" integer NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0
);

CREATE TABLE IF NOT EXISTS "teachers" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"discount_pct" numeric(6, 2) DEFAULT '0',
	"notes" text
);

CREATE INDEX IF NOT EXISTS "book_parts_book_idx" ON "book_parts" USING btree ("book_id");
CREATE INDEX IF NOT EXISTS "books_grade_idx" ON "books" USING btree ("grade_id");
CREATE INDEX IF NOT EXISTS "books_teacher_idx" ON "books" USING btree ("teacher_id");
CREATE INDEX IF NOT EXISTS "grades_stage_idx" ON "grades" USING btree ("stage_id");
CREATE INDEX IF NOT EXISTS "inv_txn_material_idx" ON "inventory_transactions" USING btree ("material_id");
CREATE INDEX IF NOT EXISTS "order_items_order_idx" ON "order_items" USING btree ("order_id");
CREATE INDEX IF NOT EXISTS "order_items_book_idx" ON "order_items" USING btree ("book_id");
CREATE INDEX IF NOT EXISTS "orders_created_idx" ON "orders" USING btree ("created_at");
CREATE INDEX IF NOT EXISTS "pdf_versions_book_idx" ON "pdf_versions" USING btree ("book_id");
CREATE INDEX IF NOT EXISTS "printing_created_idx" ON "printing_operations" USING btree ("created_at");`;
