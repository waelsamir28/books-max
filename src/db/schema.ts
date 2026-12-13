import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  numeric,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const educationalStages = pgTable("educational_stages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").default(0),
});

export const grades = pgTable(
  "grades",
  {
    id: serial("id").primaryKey(),
    stageId: integer("stage_id").notNull(),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").default(0),
  },
  (t) => [index("grades_stage_idx").on(t.stageId)],
);

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  stageId: integer("stage_id").notNull(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").default(0),
});

export const teachers = pgTable("teachers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone"),
  discountPct: numeric("discount_pct", { precision: 6, scale: 2 }).default("0"),
  notes: text("notes"),
});

export const books = pgTable(
  "books",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    stageId: integer("stage_id").notNull(),
    gradeId: integer("grade_id").notNull(),
    subjectId: integer("subject_id").notNull(),
    teacherId: integer("teacher_id").notNull(),
    academicYear: text("academic_year").default("2025/2026"),
    solved: boolean("solved").default(false),
    colorPrint: boolean("color_print").default(false),
    booklet: boolean("booklet").default(false),
    description: text("description"),
    printNotes: text("print_notes"),
    pageCount: integer("page_count").default(0),
    cover: text("cover"),
    thumbnail: text("thumbnail"),
    fileName: text("file_name"),
    filePath: text("file_path"),
    fileSize: integer("file_size").default(0),
    fixedPrice: numeric("fixed_price", { precision: 10, scale: 2 }),
    printCount: integer("print_count").default(0),
    favorite: boolean("favorite").default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [index("books_grade_idx").on(t.gradeId), index("books_teacher_idx").on(t.teacherId)],
);

export const bookParts = pgTable(
  "book_parts",
  {
    id: serial("id").primaryKey(),
    bookId: integer("book_id").notNull(),
    name: text("name").notNull(),
    startPage: integer("start_page").default(1),
    endPage: integer("end_page").default(1),
    binding: text("binding").default("small"),
    mode: text("mode").default("bw"),
    duplex: boolean("duplex").default(true),
    notes: text("notes"),
    customPrice: numeric("custom_price", { precision: 10, scale: 2 }),
    fileName: text("file_name"),
    filePath: text("file_path"),
    pageCount: integer("page_count").default(0),
    sheets: integer("sheets").default(0),
    sortOrder: integer("sort_order").default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [index("book_parts_book_idx").on(t.bookId)],
);

export const pdfVersions = pgTable(
  "pdf_versions",
  {
    id: serial("id").primaryKey(),
    bookId: integer("book_id").notNull(),
    version: integer("version").default(1),
    fileName: text("file_name"),
    filePath: text("file_path"),
    fileSize: integer("file_size").default(0),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [index("pdf_versions_book_idx").on(t.bookId)],
);

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    orderNo: text("order_no").notNull().unique(),
    studentName: text("student_name"),
    status: text("status").default("new"),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 }).default("0"),
    discountPct: numeric("discount_pct", { precision: 6, scale: 2 }).default("0"),
    discountAmount: numeric("discount_amount", { precision: 12, scale: 2 }).default("0"),
    total: numeric("total", { precision: 12, scale: 2 }).default("0"),
    materialCost: numeric("material_cost", { precision: 12, scale: 2 }).default("0"),
    profit: numeric("profit", { precision: 12, scale: 2 }).default("0"),
    paymentStatus: text("payment_status").default("unpaid"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  },
  (t) => [index("orders_created_idx").on(t.createdAt)],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").notNull(),
    bookId: integer("book_id"),
    partId: integer("part_id"),
    label: text("label").notNull(),
    subject: text("subject"),
    teacher: text("teacher"),
    qty: integer("qty").default(1),
    sheets: integer("sheets").default(0),
    mode: text("mode").default("bw"),
    binding: text("binding").default("small"),
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).default("0"),
    lineTotal: numeric("line_total", { precision: 12, scale: 2 }).default("0"),
  },
  (t) => [index("order_items_order_idx").on(t.orderId), index("order_items_book_idx").on(t.bookId)],
);

export const sales = pgTable(
  "sales",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").notNull().unique(),
    amount: numeric("amount", { precision: 12, scale: 2 }).default("0"),
    discount: numeric("discount", { precision: 12, scale: 2 }).default("0"),
    materialCost: numeric("material_cost", { precision: 12, scale: 2 }).default("0"),
    grossProfit: numeric("gross_profit", { precision: 12, scale: 2 }).default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
);

export const printingOperations = pgTable(
  "printing_operations",
  {
    id: serial("id").primaryKey(),
    bookId: integer("book_id"),
    partId: integer("part_id"),
    label: text("label").notNull(),
    pages: integer("pages").default(0),
    sheets: integer("sheets").default(0),
    mode: text("mode").default("bw"),
    binding: text("binding").default("small"),
    cost: numeric("cost", { precision: 10, scale: 2 }).default("0"),
    status: text("status").default("prepared"),
    printer: text("printer"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  },
  (t) => [index("printing_created_idx").on(t.createdAt)],
);

export const materials = pgTable("materials", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").default("paper"),
  unit: text("unit").default("unit"),
  stock: numeric("stock", { precision: 12, scale: 2 }).default("0"),
  minStock: numeric("min_stock", { precision: 12, scale: 2 }).default("0"),
  unitCost: numeric("unit_cost", { precision: 10, scale: 2 }).default("0"),
});

export const inventoryTransactions = pgTable(
  "inventory_transactions",
  {
    id: serial("id").primaryKey(),
    materialId: integer("material_id").notNull(),
    type: text("type").notNull(),
    qty: numeric("qty", { precision: 12, scale: 2 }).notNull(),
    cost: numeric("cost", { precision: 12, scale: 2 }).default("0"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [index("inv_txn_material_idx").on(t.materialId)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const activityLogs = pgTable("activity_logs", {
  id: serial("id").primaryKey(),
  action: text("action").notNull(),
  entity: text("entity"),
  detail: text("detail"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const favorites = pgTable(
  "favorites",
  {
    id: serial("id").primaryKey(),
    bookId: integer("book_id").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
);
