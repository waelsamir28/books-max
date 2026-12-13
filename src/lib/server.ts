import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as t from "@/db/schema";
import { ensureSeed, getSetting, setSetting, LIBRARY_DEFAULTS, PRINTING_DEFAULTS, BACKUP_DEFAULTS } from "@/lib/seed";
import { DEFAULT_PRICING, calcPrice, type PricingConfig } from "@/lib/pricing";

const DATA_BASE = process.env.ALG_DATA_DIR || path.join(process.cwd(), ".data");
export const PDF_DIR = path.join(DATA_BASE, "pdfs");
export const BACKUP_DIR = path.join(DATA_BASE, "backups");

export const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const ok = (data: unknown) => NextResponse.json(data);
export const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

export async function ensureDirs() {
  await fs.mkdir(PDF_DIR, { recursive: true });
  await fs.mkdir(BACKUP_DIR, { recursive: true });
}

export async function log(action: string, entity: string, detail: string) {
  await db.insert(t.activityLogs).values({ action, entity, detail });
}

export async function readBody(req: Request): Promise<Record<string, any>> {
  try {
    return (await req.json()) as Record<string, any>;
  } catch {
    return {} as Record<string, any>;
  }
}

export async function savePdf(file: File) {
  await ensureDirs();
  const ext = path.extname(file.name || "").toLowerCase() || ".pdf";
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(PDF_DIR, id), bytes);
  return { id, size: bytes.length, originalName: file.name || "document.pdf" };
}

export async function servePdf(name: string) {
  const safe = path.basename(name);
  const full = path.join(PDF_DIR, safe);
  if (!full.startsWith(PDF_DIR)) return bad("مسار غير صحيح", 400);
  const buf = await fs.readFile(full).catch(() => null);
  if (!buf) return bad("الملف غير موجود", 404);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safe}"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}

export async function listBackups() {
  const files = await fs.readdir(BACKUP_DIR).catch(() => [] as string[]);
  const list = await Promise.all(
    files.map(async (f) => {
      const st = await fs.stat(path.join(BACKUP_DIR, f));
      return { name: f, size: st.size, createdAt: st.mtime.toISOString() };
    }),
  );
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ─────────────────────────── bootstrap ─────────────────────────── */

export async function bootstrap() {
  await ensureSeed();
  const [stages, grades, subjects, teachers, books, parts, orders, orderItems, materials, invTxns, ops, logs, sales] =
    await Promise.all([
      db.select().from(t.educationalStages).orderBy(t.educationalStages.sortOrder),
      db.select().from(t.grades).orderBy(t.grades.sortOrder),
      db.select().from(t.subjects).orderBy(t.subjects.sortOrder),
      db.select().from(t.teachers).orderBy(t.teachers.name),
      db.select().from(t.books).orderBy(desc(t.books.updatedAt)),
      db.select().from(t.bookParts).orderBy(t.bookParts.sortOrder, t.bookParts.id),
      db.select().from(t.orders).orderBy(desc(t.orders.createdAt)).limit(150),
      db.select().from(t.orderItems),
      db.select().from(t.materials).orderBy(t.materials.id),
      db.select().from(t.inventoryTransactions).orderBy(desc(t.inventoryTransactions.createdAt)).limit(80),
      db.select().from(t.printingOperations).orderBy(desc(t.printingOperations.createdAt)).limit(60),
      db.select().from(t.activityLogs).orderBy(desc(t.activityLogs.createdAt)).limit(30),
      db.select().from(t.sales),
    ]);

  const teacherMap = new Map(teachers.map((x) => [x.id, x]));
  const subjectMap = new Map(subjects.map((x) => [x.id, x]));
  const gradeMap = new Map(grades.map((x) => [x.id, x]));
  const stageMap = new Map(stages.map((x) => [x.id, x]));

  const itemsByBook = new Map<number, number>();
  const itemsByOrder = new Map<number, typeof orderItems>();
  for (const it of orderItems) {
    itemsByBook.set(it.bookId ?? 0, (itemsByBook.get(it.bookId ?? 0) ?? 0) + (it.qty ?? 1));
    const arr = itemsByOrder.get(it.orderId) ?? [];
    arr.push(it);
    itemsByOrder.set(it.orderId, arr);
  }

  const partsByBook = new Map<number, typeof parts>();
  for (const p of parts) {
    const arr = partsByBook.get(p.bookId) ?? [];
    arr.push(p);
    partsByBook.set(p.bookId, arr);
  }

  const enrichedBooks = books.map((b) => ({
    ...b,
    teacherName: teacherMap.get(b.teacherId)?.name ?? "—",
    subjectName: subjectMap.get(b.subjectId)?.name ?? "—",
    gradeName: gradeMap.get(b.gradeId)?.name ?? "—",
    stageName: stageMap.get(b.stageId)?.name ?? "—",
    requestCount: itemsByBook.get(b.id) ?? 0,
    parts: partsByBook.get(b.id) ?? [],
  }));

  const enrichedOrders = orders.map((o) => ({ ...o, items: itemsByOrder.get(o.id) ?? [] }));

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const isToday = (d: Date | null) => !!d && new Date(d) >= startOfDay;
  const isMonth = (d: Date | null) => !!d && new Date(d) >= startOfMonth;

  const todaySales = sales.filter((s) => isToday(s.createdAt)).reduce((a, s) => a + num(s.amount), 0);
  const monthRevenue = sales.filter((s) => isMonth(s.createdAt)).reduce((a, s) => a + num(s.amount), 0);
  const materialCost = sales.reduce((a, s) => a + num(s.materialCost), 0);
  const netProfit = sales.reduce((a, s) => a + num(s.grossProfit), 0);

  const stats = {
    totalBooks: books.length,
    totalParts: parts.length,
    todaySales,
    todayOrders: orders.filter((o) => isToday(o.createdAt)).length,
    totalOps: ops.length,
    monthRevenue,
    materialCost,
    netProfit,
    pendingOrders: orders.filter((o) => !["completed", "delivered", "cancelled"].includes(o.status ?? "")).length,
  };

  const [library, pricing, printing, backup, theme] = await Promise.all([
    getSetting("library", LIBRARY_DEFAULTS),
    getSetting<PricingConfig>("pricing", DEFAULT_PRICING),
    getSetting("printing", PRINTING_DEFAULTS),
    getSetting("backup", BACKUP_DEFAULTS),
    getSetting("theme", "dark"),
  ]);

  return {
    library,
    pricing,
    printing,
    backup,
    theme,
    stages,
    grades,
    subjects,
    teachers,
    books: enrichedBooks,
    orders: enrichedOrders,
    materials,
    invTxns,
    ops,
    logs,
    stats,
    lowStock: materials.filter((m) => num(m.stock) <= num(m.minStock)),
  };
}

/* ──────────────────────── stock deduction ──────────────────────── */

async function deductStock(items: any[]) {
  const materials = await db.select().from(t.materials);
  const paper = materials.filter((m) => m.category === "paper").sort((a, b) => num(b.unitCost) - num(a.unitCost))[0];
  const cover = materials.find((m) => m.name.includes("بلاستيك"));
  const sheets = items.reduce((a, i) => a + num(i.sheets) * num(i.qty), 0);
  const bindings = items.filter((i) => i.binding && i.binding !== "none").length;

  if (paper && sheets > 0) {
    const next = Math.max(0, num(paper.stock) - sheets);
    await db.update(t.materials).set({ stock: String(next) }).where(eq(t.materials.id, paper.id));
    await db.insert(t.inventoryTransactions).values({
      materialId: paper.id,
      type: "consume",
      qty: String(sheets),
      cost: paper.unitCost ?? "0",
      note: "خصم أوراق عند تأكيد الطلب",
    });
  }
  if (cover && bindings > 0) {
    const next = Math.max(0, num(cover.stock) - bindings);
    await db.update(t.materials).set({ stock: String(next) }).where(eq(t.materials.id, cover.id));
    await db.insert(t.inventoryTransactions).values({
      materialId: cover.id,
      type: "consume",
      qty: String(bindings),
      cost: cover.unitCost ?? "0",
      note: "خصم أغلفة عند تأكيد الطلب",
    });
  }
}

/* ──────────────────────── action router ──────────────────────── */

export async function handleAction(action: string, b: Record<string, any>): Promise<Response> {
  await ensureSeed();

  switch (action) {
    case "saveSettings": {
      for (const [k, v] of Object.entries(b.settings ?? {})) await setSetting(k, v);
      await log("update", "settings", `تحديث الإعدادات: ${Object.keys(b.settings ?? {}).join("، ")}`);
      return ok({ ok: true });
    }

    case "createBook": {
      if (!b.title) return bad("عنوان الكتاب مطلوب");
      const rows = await db
        .insert(t.books)
        .values({
          title: String(b.title),
          stageId: num(b.stageId),
          gradeId: num(b.gradeId),
          subjectId: num(b.subjectId),
          teacherId: num(b.teacherId),
          academicYear: b.academicYear ?? "2025/2026",
          solved: !!b.solved,
          colorPrint: !!b.colorPrint,
          booklet: !!b.booklet,
          description: b.description ?? null,
          printNotes: b.printNotes ?? null,
          pageCount: num(b.pageCount),
          cover: b.cover ?? "/images/cover-a.jpg",
          fixedPrice: b.fixedPrice != null && b.fixedPrice !== "" ? String(b.fixedPrice) : null,
        })
        .returning();
      await log("create", "book", `إضافة كتاب: ${rows[0].title}`);
      return ok(rows[0]);
    }

    case "updateBook": {
      const id = num(b.id);
      const patch: Record<string, any> = { updatedAt: new Date() };
      const allowed = [
        "title", "stageId", "gradeId", "subjectId", "teacherId", "academicYear", "solved",
        "colorPrint", "booklet", "description", "printNotes", "cover", "favorite", "pageCount",
        "filePath", "fileName", "fileSize", "thumbnail",
      ];
      for (const k of allowed) if (k in b) patch[k] = b[k];
      if ("fixedPrice" in b) patch.fixedPrice = b.fixedPrice === "" || b.fixedPrice == null ? null : String(b.fixedPrice);
      await db.update(t.books).set(patch).where(eq(t.books.id, id));
      await log("update", "book", b.favorite != null ? "تحديث المفضلة" : "تعديل بيانات كتاب");
      return ok({ ok: true });
    }

    case "deleteBook": {
      const id = num(b.id);
      const parts = await db.select().from(t.bookParts).where(eq(t.bookParts.bookId, id));
      if (parts.length) return bad("لا يمكن حذف كتاب يحتوي على أجزاء — احذف الأجزاء أولاً");
      await db.delete(t.books).where(eq(t.books.id, id));
      await log("delete", "book", "حذف كتاب");
      return ok({ ok: true });
    }

    case "createPart": {
      const rows = await db
        .insert(t.bookParts)
        .values({
          bookId: num(b.bookId),
          name: String(b.name || "جزء"),
          startPage: num(b.startPage) || 1,
          endPage: num(b.endPage) || 1,
          binding: b.binding ?? "small",
          mode: b.mode ?? "bw",
          duplex: !!b.duplex,
          notes: b.notes ?? null,
          customPrice: b.customPrice != null && b.customPrice !== "" ? String(b.customPrice) : null,
          fileName: b.fileName ?? null,
          filePath: b.filePath ?? null,
          pageCount: num(b.pageCount),
          sheets: num(b.sheets),
          sortOrder: num(b.sortOrder),
        })
        .returning();
      await log("create", "part", `إضافة جزء: ${rows[0].name}`);
      return ok(rows[0]);
    }

    case "updatePart": {
      const patch: Record<string, any> = {};
      for (const k of ["name", "binding", "mode", "duplex", "notes", "startPage", "endPage", "pageCount", "sheets"]) {
        if (k in b) patch[k] = b[k];
      }
      if ("customPrice" in b) patch.customPrice = b.customPrice == null || b.customPrice === "" ? null : String(b.customPrice);
      await db.update(t.bookParts).set(patch).where(eq(t.bookParts.id, num(b.id)));
      return ok({ ok: true });
    }

    case "deletePart": {
      await db.delete(t.bookParts).where(eq(t.bookParts.id, num(b.id)));
      await log("delete", "part", "حذف جزء");
      return ok({ ok: true });
    }

    case "createOrder": {
      const items: any[] = Array.isArray(b.items) ? b.items : [];
      if (!items.length) return bad("الطلب فارغ — أضف أجزاء أو كتيّباً أولاً");
      const subtotal = items.reduce((a, i) => a + num(i.lineTotal), 0);
      const discountPct = num(b.discountPct);
      const discountAmount = Math.round(subtotal * discountPct) / 100;
      const total = subtotal - discountAmount;
      const materialCost = Math.round(items.reduce((a, i) => a + num(i.sheets) * num(i.qty) * 0.55, 0) * 100) / 100;
      const seq = (await db.select({ c: sql<number>`count(*)` }).from(t.orders))[0]?.c ?? 0;
      const orderNo = `ALG-${new Date().getFullYear()}-${String(num(seq) + 1001).padStart(4, "0")}`;
      const status = b.status ?? "new";
      const confirmed = status === "completed" || status === "delivered";

      const rows = await db
        .insert(t.orders)
        .values({
          orderNo,
          studentName: b.studentName ?? null,
          status,
          subtotal: String(subtotal),
          discountPct: String(discountPct),
          discountAmount: String(discountAmount),
          total: String(total),
          materialCost: String(materialCost),
          profit: String(Math.round((total - materialCost) * 100) / 100),
          paymentStatus: b.paymentStatus ?? "unpaid",
          notes: b.notes ?? null,
          confirmedAt: confirmed ? new Date() : null,
        })
        .returning();
      const order = rows[0];

      await db.insert(t.orderItems).values(
        items.map((i) => ({
          orderId: order.id,
          bookId: i.bookId ?? null,
          partId: i.partId ?? null,
          label: String(i.label ?? "بند"),
          subject: i.subject ?? null,
          teacher: i.teacher ?? null,
          qty: num(i.qty) || 1,
          sheets: num(i.sheets),
          mode: i.mode ?? "bw",
          binding: i.binding ?? "small",
          unitPrice: String(num(i.unitPrice)),
          lineTotal: String(num(i.lineTotal)),
        })),
      );

      if (confirmed) {
        await db.insert(t.sales).values({
          orderId: order.id,
          amount: String(total),
          discount: String(discountAmount),
          materialCost: String(materialCost),
          grossProfit: String(Math.round((total - materialCost) * 100) / 100),
        });
        await deductStock(items);
      }
      await log("order", "order", `إنشاء طلب ${orderNo}`);
      return ok(order);
    }

    case "updateOrder": {
      const id = num(b.id);
      const [current] = await db.select().from(t.orders).where(eq(t.orders.id, id));
      if (!current) return bad("الطلب غير موجود", 404);
      const status = b.status ?? current.status;
      const confirmed = status === "completed" || status === "delivered";
      await db
        .update(t.orders)
        .set({
          status,
          paymentStatus: b.paymentStatus ?? current.paymentStatus,
          notes: "notes" in b ? b.notes : current.notes,
          studentName: "studentName" in b ? b.studentName : current.studentName,
          confirmedAt: confirmed ? (current.confirmedAt ?? new Date()) : null,
        })
        .where(eq(t.orders.id, id));
      if (confirmed && !current.confirmedAt) {
        const items = await db.select().from(t.orderItems).where(eq(t.orderItems.orderId, id));
        await db.insert(t.sales).values({
          orderId: id,
          amount: current.total ?? "0",
          discount: current.discountAmount ?? "0",
          materialCost: current.materialCost ?? "0",
          grossProfit: current.profit ?? "0",
        });
        await deductStock(items);
      }
      await log("order", "order", `تحديث حالة الطلب ${current.orderNo} → ${status}`);
      return ok({ ok: true });
    }

    case "deleteOrder": {
      const id = num(b.id);
      await db.delete(t.orderItems).where(eq(t.orderItems.orderId, id));
      await db.delete(t.orders).where(eq(t.orders.id, id));
      await log("delete", "order", "حذف طلب");
      return ok({ ok: true });
    }

    case "createOp": {
      const pricing = await getSetting<PricingConfig>("pricing", DEFAULT_PRICING);
      const calc = calcPrice({
        pages: num(b.pages),
        mode: b.mode ?? "bw",
        duplex: b.duplex !== false,
        bindingKey: b.binding ?? null,
        config: pricing,
      });
      const rows = await db
        .insert(t.printingOperations)
        .values({
          bookId: b.bookId ?? null,
          partId: b.partId ?? null,
          label: String(b.label ?? "عملية طباعة"),
          pages: num(b.pages),
          sheets: calc.sheets,
          mode: b.mode ?? "bw",
          binding: calc.bindingKey,
          cost: String(calc.total),
          status: "prepared",
          printer: b.printer ?? null,
          notes: b.notes ?? null,
        })
        .returning();
      await log("print", "printing", `تحضير عملية: ${rows[0].label}`);
      return ok(rows[0]);
    }

    case "updateOp": {
      const id = num(b.id);
      const [op] = await db.select().from(t.printingOperations).where(eq(t.printingOperations.id, id));
      if (!op) return bad("العملية غير موجودة", 404);
      const status = b.status ?? op.status;
      const done = status === "completed";
      await db
        .update(t.printingOperations)
        .set({
          status,
          notes: "notes" in b ? b.notes : op.notes,
          printer: b.printer ?? op.printer,
          confirmedAt: done ? (op.confirmedAt ?? new Date()) : null,
        })
        .where(eq(t.printingOperations.id, id));
      if (done && op.bookId) {
        await db.update(t.books).set({ printCount: sql`${t.books.printCount} + 1` }).where(eq(t.books.id, op.bookId));
      }
      await log("print", "printing", `تحديث حالة الطباعة → ${status}`);
      return ok({ ok: true });
    }

    case "materialTxn": {
      const id = num(b.materialId);
      const type = String(b.type ?? "purchase");
      const qty = num(b.qty);
      const [mat] = await db.select().from(t.materials).where(eq(t.materials.id, id));
      if (!mat) return bad("المادة غير موجودة", 404);
      const current = num(mat.stock);
      const next = type === "consume" ? current - qty : type === "adjust" ? qty : current + qty;
      if (next < 0) return bad("الكمية المتاحة غير كافية");
      await db.update(t.materials).set({ stock: String(next) }).where(eq(t.materials.id, id));
      await db.insert(t.inventoryTransactions).values({
        materialId: id,
        type,
        qty: String(qty),
        cost: String(num(b.cost) || num(mat.unitCost)),
        note: b.note ?? null,
      });
      await log("inventory", "material", `${mat.name}: ${type} ${qty}`);
      return ok({ ok: true, stock: next });
    }

    case "updateMaterial": {
      await db
        .update(t.materials)
        .set({
          name: b.name ?? undefined,
          stock: b.stock != null ? String(num(b.stock)) : undefined,
          minStock: b.minStock != null ? String(num(b.minStock)) : undefined,
          unitCost: b.unitCost != null ? String(num(b.unitCost)) : undefined,
        })
        .where(eq(t.materials.id, num(b.id)));
      return ok({ ok: true });
    }

    case "createMaterial": {
      const rows = await db
        .insert(t.materials)
        .values({
          name: String(b.name ?? "مادة جديدة"),
          category: b.category ?? "other",
          unit: b.unit ?? "وحدة",
          stock: String(num(b.stock)),
          minStock: String(num(b.minStock)),
          unitCost: String(num(b.unitCost)),
        })
        .returning();
      await log("create", "material", `إضافة مادة: ${rows[0].name}`);
      return ok(rows[0]);
    }

    case "createBackup": {
      await ensureDirs();
      const dump = await bootstrap();
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const name = `ALG-BOOKS-backup-${stamp}.json`;
      const payload = JSON.stringify(
        { app: "ALG-BOOKS", version: 1, createdAt: new Date().toISOString(), data: dump },
        null,
        2,
      );
      await fs.writeFile(path.join(BACKUP_DIR, name), payload, "utf8");
      const prev = await getSetting("backup", BACKUP_DEFAULTS);
      await setSetting("backup", { ...prev, lastRun: new Date().toISOString() });
      await log("backup", "database", `نسخة احتياطية: ${name}`);
      return ok({ ok: true, name, bytes: payload.length });
    }

    default:
      return bad(`إجراء غير معروف: ${action}`, 404);
  }
}
