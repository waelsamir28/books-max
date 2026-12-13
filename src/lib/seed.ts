import { eq } from "drizzle-orm";
import { db, pool } from "@/db";
import * as t from "@/db/schema";
import { SCHEMA_INIT_SQL } from "@/db/schemaInit";
import { DEFAULT_PRICING, type PricingConfig } from "@/lib/pricing";

export const LIBRARY_DEFAULTS = {
  name: "مكتبة ومطبعة ALG-BOOKS",
  phone: "01222355769",
  developer: "م/ وائل الجمال",
  academicYear: "2025/2026",
  theme: "dark",
  language: "ar-EG",
  logo: "openbook",
};

export const PRINTING_DEFAULTS = {
  foxitPath: "C:\\Program Files\\Foxit Software\\Foxit Reader\\FoxitReader.exe",
  defaultPrinter: "HP LaserJet Pro M404dn",
  defaultDuplex: true,
  autoOpen: true,
};

export const BACKUP_DEFAULTS = {
  auto: true,
  intervalHours: 24,
  keep: 10,
  lastRun: null as string | null,
};

let inflight: Promise<void> | null = null;

export function ensureSeed(): Promise<void> {
  if (!inflight) {
    inflight = run().catch((e) => {
      inflight = null;
      throw e;
    });
  }
  return inflight;
}

async function put(key: string, value: unknown) {
  await db
    .insert(t.settings)
    .values({ key, value: JSON.stringify(value), updatedAt: new Date() })
    .onConflictDoUpdate({ target: t.settings.key, set: { value: JSON.stringify(value), updatedAt: new Date() } });
}

async function run() {
  // Ensure schema exists (idempotent) — needed for fresh desktop installs.
  await pool.query(SCHEMA_INIT_SQL);

  const flag = await db.select().from(t.settings).where(eq(t.settings.key, "seeded")).limit(1);
  if (flag.length) return;

  // ── Academic structure ────────────────────────────────────────────────
  const stageRows = await db
    .insert(t.educationalStages)
    .values([
      { name: "المرحلة الابتدائية", sortOrder: 1 },
      { name: "المرحلة الإعدادية", sortOrder: 2 },
      { name: "المرحلة الثانوية", sortOrder: 3 },
    ])
    .returning();
  const [primary, prep, secondary] = stageRows;

  const gradeRows = await db
    .insert(t.grades)
    .values([
      { stageId: primary.id, name: "الصف الرابع الابتدائي", sortOrder: 1 },
      { stageId: primary.id, name: "الصف الخامس الابتدائي", sortOrder: 2 },
      { stageId: primary.id, name: "الصف السادس الابتدائي", sortOrder: 3 },
      { stageId: prep.id, name: "الصف الأول الإعدادي", sortOrder: 1 },
      { stageId: prep.id, name: "الصف الثاني الإعدادي", sortOrder: 2 },
      { stageId: prep.id, name: "الصف الثالث الإعدادي", sortOrder: 3 },
      { stageId: secondary.id, name: "الصف الأول الثانوي", sortOrder: 1 },
      { stageId: secondary.id, name: "الصف الثاني الثانوي", sortOrder: 2 },
      { stageId: secondary.id, name: "الصف الثالث الثانوي", sortOrder: 3 },
    ])
    .returning();

  const subjectRows = await db
    .insert(t.subjects)
    .values([
      { stageId: primary.id, name: "اللغة العربية", sortOrder: 1 },
      { stageId: primary.id, name: "العلوم", sortOrder: 2 },
      { stageId: primary.id, name: "الرياضيات", sortOrder: 3 },
      { stageId: prep.id, name: "الرياضيات", sortOrder: 1 },
      { stageId: prep.id, name: "الفيزياء", sortOrder: 2 },
      { stageId: prep.id, name: "اللغة العربية", sortOrder: 3 },
      { stageId: secondary.id, name: "الرياضيات", sortOrder: 1 },
      { stageId: secondary.id, name: "الفيزياء", sortOrder: 2 },
      { stageId: secondary.id, name: "الكيمياء", sortOrder: 3 },
      { stageId: secondary.id, name: "الأحياء", sortOrder: 4 },
      { stageId: secondary.id, name: "اللغة العربية", sortOrder: 5 },
      { stageId: secondary.id, name: "اللغة الإنجليزية", sortOrder: 6 },
    ])
    .returning();

  const S = (n: string) => subjectRows.find((s) => s.name === n && s.stageId === secondary.id)!.id;
  const P = (n: string) => subjectRows.find((s) => s.name === n && s.stageId === prep.id)!.id;
  const PR = (n: string) => subjectRows.find((s) => s.name === n && s.stageId === primary.id)!.id;

  const teacherRows = await db
    .insert(t.teachers)
    .values([
      { name: "أ. محمد عبد الله", phone: "01001234567", discountPct: "5", notes: "كلية العلوم — 12 سنة خبرة" },
      { name: "أ. منى السيد", phone: "01112223344", discountPct: "0", notes: "مدرّسة فيزياء الثانوية العامة" },
      { name: "أ. خالد فؤاد", phone: "01223334455", discountPct: "3", notes: "كيمياء عضوية" },
      { name: "أ. سارة محمود", phone: "01009998877", discountPct: "0", notes: "أحياء — إعدادي وثانوي" },
      { name: "أ. أحمد الجزار", phone: "01277776655", discountPct: "4", notes: "نحو وبلاغة" },
      { name: "أ. هبة سامي", phone: "01555554433", discountPct: "0", notes: "إنجليزي" },
    ])
    .returning();
  const T = (n: string) => teacherRows.find((x) => x.name === n)!.id;
  const G = (n: string) => gradeRows.find((g) => g.name === n)!.id;

  const covers = ["/images/cover-a.jpg", "/images/cover-b.jpg", "/images/cover-c.jpg"];
  const bookData: Array<{
    title: string;
    stage: number;
    grade: string;
    subject: number;
    teacher: string;
    solved: boolean;
    color: boolean;
    booklet: boolean;
    pages: number;
    notes: string;
    desc: string;
    fixed?: string;
  }> = [
    {
      title: "الرياضيات — الجزء الأول: الجبر والهندسة",
      stage: secondary.id,
      grade: "الصف الثالث الثانوي",
      subject: S("الرياضيات"),
      teacher: "أ. محمد عبد الله",
      solved: true,
      color: false,
      booklet: true,
      pages: 186,
      notes: "طباعة على ورق 70 جم — كتيّب داخلي، تجليد صغير",
      desc: "مراجعة كاملة لوحدات الجبر مع حلول نموذجية لأسئلة الوزارة.",
    },
    {
      title: "الفيزياء — مراجعة شاملة للثانوية العامة",
      stage: secondary.id,
      grade: "الصف الثالث الثانوي",
      subject: S("الفيزياء"),
      teacher: "أ. منى السيد",
      solved: true,
      color: true,
      booklet: false,
      pages: 240,
      notes: "ألوان — رسومات فصلية ملوّنة، تجليد كبير",
      desc: "240 صفحة تغطي الميكانيكا والكهرباء مع تجارب القياس.",
      fixed: "220",
    },
    {
      title: "الكيمياء — الجزء الثاني: الكيمياء العضوية",
      stage: secondary.id,
      grade: "الصف الثاني الثانوي",
      subject: S("الكيمياء"),
      teacher: "أ. خالد فؤاد",
      solved: false,
      color: false,
      booklet: true,
      pages: 132,
      notes: "أبيض وأسود، وجهان، ورق 80 جم",
      desc: "مذكرة العضوية: السلاسل والمركبات مع تمارين محلولة جزئياً.",
    },
    {
      title: "الأحياء — مذكرة الأحياء العامة",
      stage: secondary.id,
      grade: "الصف الثاني الثانوي",
      subject: S("الأحياء"),
      teacher: "أ. سارة محمود",
      solved: true,
      color: false,
      booklet: false,
      pages: 158,
      notes: "صور أشعة تحتاج ورق 80 جم",
      desc: "التغذية والتنفس والجهاز العصبي بصور توضيحية.",
    },
    {
      title: "اللغة العربية — النحو والبلاغة",
      stage: secondary.id,
      grade: "الصف الثالث الثانوي",
      subject: S("اللغة العربية"),
      teacher: "أ. أحمد الجزار",
      solved: true,
      color: false,
      booklet: true,
      pages: 204,
      notes: "تجليد وسط — يُطبع على دفعتين",
      desc: "ال نحو في 20 قاعدة + البلاغة الكاملة مع نماذج امتحانات.",
    },
    {
      title: "اللغة الإنجليزية — Grammar in Practice",
      stage: secondary.id,
      grade: "الصف الثالث الثانوي",
      subject: S("اللغة الإنجليزية"),
      teacher: "أ. هبة سامي",
      solved: false,
      color: false,
      booklet: false,
      pages: 96,
      notes: "صفحات ملوّنة جزئياً — يُفضّل أبيض وأسود",
      desc: "قواعد + تمارين إضافية للمراجعة السريعة قبل الامتحان.",
    },
    {
      title: "الرياضيات — المراجعة النهائية (إعدادي)",
      stage: prep.id,
      grade: "الصف الثالث الإعدادي",
      subject: P("الرياضيات"),
      teacher: "أ. محمد عبد الله",
      solved: true,
      color: false,
      booklet: true,
      pages: 120,
      notes: "كتيّب داخلي — تجليد صغير",
      desc: "الهندسة والتحليل مع بنك أسئلة الوزارة.",
    },
    {
      title: "الفيزياء — الأول الإعدادي",
      stage: prep.id,
      grade: "الصف الأول الإعدادي",
      subject: P("الفيزياء"),
      teacher: "أ. منى السيد",
      solved: false,
      color: false,
      booklet: false,
      pages: 88,
      notes: "وجهان — ورق 70 جم",
      desc: "القياس والحركة والطاقة بلغة مبسطة.",
    },
    {
      title: "اللغة العربية — الإملاء والقراءة",
      stage: primary.id,
      grade: "الصف الرابع الابتدائي",
      subject: PR("اللغة العربية"),
      teacher: "أ. أحمد الجزار",
      solved: false,
      color: true,
      booklet: false,
      pages: 64,
      notes: "ملوّن — صور للأطفال، ورق 80 جم",
      desc: "تدريبات إملائية ونصوص قصيرة مصورة.",
    },
    {
      title: "العلوم — العلوم العامة",
      stage: primary.id,
      grade: "الصف الخامس الابتدائي",
      subject: PR("العلوم"),
      teacher: "أ. سارة محمود",
      solved: false,
      color: true,
      booklet: false,
      pages: 76,
      notes: "ملوّن — تجليد بلاستيك",
      desc: "الطاقة والمادة والكواكب بصور تجريبية.",
    },
    {
      title: "الكيمياء — مراجعة ليلة الامتحان",
      stage: secondary.id,
      grade: "الصف الثالث الثانوي",
      subject: S("الكيمياء"),
      teacher: "أ. خالد فؤاد",
      solved: true,
      color: true,
      booklet: true,
      pages: 54,
      notes: "ملوّن — 54 صفحة سريعة قبل الامتحان",
      desc: "ملخص مكثف في 54 صفحة.",
      fixed: "60",
    },
    {
      title: "الفيزياء — دليل العمليات والمختبر",
      stage: secondary.id,
      grade: "الصف الثاني الثانوي",
      subject: S("الفيزياء"),
      teacher: "أ. منى السيد",
      solved: false,
      color: false,
      booklet: false,
      pages: 70,
      notes: "أبيض وأسود — جدول عمليات",
      desc: "خطوات التجارب وجدول القراءات.",
    },
  ];

  const bookRows: Array<typeof t.books.$inferSelect> = [];
  for (let i = 0; i < bookData.length; i++) {
    const b = bookData[i];
    const gradeRow = gradeRows.find((g) => g.name === b.grade)!;
    const daysAgo = (i * 3) % 40;
    const created = new Date(Date.now() - (daysAgo + 6) * 86400000);
    const updated = new Date(Date.now() - daysAgo * 86400000);
    const rows = await db
      .insert(t.books)
      .values({
        title: b.title,
        stageId: b.stage,
        gradeId: gradeRow.id,
        subjectId: b.subject,
        teacherId: T(b.teacher),
        academicYear: "2025/2026",
        solved: b.solved,
        colorPrint: b.color,
        booklet: b.booklet,
        description: b.desc,
        printNotes: b.notes,
        pageCount: b.pages,
        cover: covers[i % covers.length],
        fixedPrice: b.fixed ?? null,
        printCount: 4 + ((i * 7) % 23),
        favorite: i === 1 || i === 4,
        createdAt: created,
        updatedAt: updated,
      })
      .returning();
    bookRows.push(rows[0]);
  }

  // Parts for the first two books
  const partDefs: Array<[number, string, number, number, string, boolean]> = [
    [0, "الجزء الأول — الجبر", 1, 94, "small", true],
    [0, "الجزء الثاني — الهندسة", 95, 186, "medium", true],
    [1, "الميكانيكا", 1, 120, "large", false],
    [1, "الكهرباء والمغناطيسية", 121, 240, "large", false],
    [4, "النحو — القسم الأول", 1, 100, "medium", true],
    [4, "البلاغة — القسم الثاني", 101, 204, "medium", true],
  ];
  for (const [bi, name, from, to, binding, duplex] of partDefs) {
    const book = bookRows[bi];
    await db.insert(t.bookParts).values({
      bookId: book.id,
      name,
      startPage: from,
      endPage: to,
      binding,
      mode: book.colorPrint ? "color" : "bw",
      duplex,
      notes: null,
      pageCount: to - from + 1,
      sheets: duplex ? Math.ceil((to - from + 1) / 2) : to - from + 1,
      sortOrder: 0,
    });
  }

  // ── Materials / inventory ─────────────────────────────────────────────
  const materialRows = await db
    .insert(t.materials)
    .values([
      { name: "ورق A4 — 70 جم", category: "paper", unit: "ورقة", stock: "4200", minStock: "1000", unitCost: "0.45" },
      { name: "ورق A4 — 80 جم", category: "paper", unit: "ورقة", stock: "1750", minStock: "1000", unitCost: "0.55" },
      { name: "ورق A3 — 80 جم", category: "paper", unit: "ورقة", stock: "310", minStock: "400", unitCost: "1.20" },
      { name: "بلاستيك تجليد شفاف", category: "cover", unit: "ملف", stock: "260", minStock: "100", unitCost: "1.50" },
      { name: "كرتون تجليد مقوى", category: "cover", unit: "ملف", stock: "46", minStock: "60", unitCost: "3.50" },
      { name: "دبابيس تدبيس", category: "finishing", unit: "علبة", stock: "34", minStock: "10", unitCost: "12.00" },
      { name: "خيط تجليد حراري", category: "binding", unit: "متر", stock: "180", minStock: "50", unitCost: "2.00" },
    ])
    .returning();

  const txnValues: Array<{
    materialId: number;
    type: string;
    qty: string;
    cost: string;
    note: string;
    createdAt: Date;
  }> = [];
  materialRows.forEach((m, i) => {
    txnValues.push({
      materialId: m.id,
      type: "purchase",
      qty: m.stock ?? "0",
      cost: m.unitCost ?? "0",
      note: "رصيد افتتاحي — توريد أولي",
      createdAt: new Date(Date.now() - (30 + i) * 86400000),
    });
    if (i < 4) {
      txnValues.push({
        materialId: m.id,
        type: "consume",
        qty: i === 0 ? "860" : "240",
        cost: m.unitCost ?? "0",
        note: "استهلاك أوامر الطباعة هذا الأسبوع",
        createdAt: new Date(Date.now() - (i + 1) * 86400000),
      });
    }
  });
  await db.insert(t.inventoryTransactions).values(txnValues);

  // ── Orders & sales ────────────────────────────────────────────────────
  const students = ["محمود عادل", "سارة ياسر", "يوسف شريف", "نورهان مصطفى", "كريم أشرف", "مي زكريا", "عبد الرحمن طارق", "جنى أيمن"];
  const offsets = [0, 0, 0, 1, 1, 2, 3, 4, 6, 7, 9, 12, 15, 19];
  const statuses = ["completed", "delivered", "printing", "ready", "preparing", "completed", "delivered", "completed", "new", "completed", "delivered", "completed", "cancelled", "completed"];

  const orderRows = [];
  for (let i = 0; i < offsets.length; i++) {
    const created = new Date(Date.now() - offsets[i] * 86400000 - (i % 5) * 3600000);
    const itemsCount = 1 + (i % 3);
    const items = [];
    let subtotal = 0;
    let sheetsTotal = 0;
    for (let k = 0; k < itemsCount; k++) {
      const book = bookRows[(i * 3 + k * 5) % bookRows.length];
      const qty = 1 + ((i + k) % 3);
      const sheets = Math.ceil(((book.pageCount ?? 0) / 2) * qty);
      const unit = 25 + ((i * 7 + k * 11) % 60);
      subtotal += unit * qty;
      sheetsTotal += sheets;
      items.push({ book, qty, sheets, unit, k });
    }
    const discountPct = i % 4 === 0 ? 5 : 0;
    const discount = Math.round((subtotal * discountPct) / 100);
    const total = subtotal - discount;
    const material = Math.round(sheetsTotal * 0.5);
    const status = statuses[i];
    const confirmed = status === "completed" || status === "delivered";

    const rows = await db
      .insert(t.orders)
      .values({
        orderNo: `ALG-${2026}-${String(1041 + i).padStart(4, "0")}`,
        studentName: students[i % students.length],
        status,
        subtotal: String(subtotal),
        discountPct: String(discountPct),
        discountAmount: String(discount),
        total: String(total),
        materialCost: String(material),
        profit: String(total - material),
        paymentStatus: i % 3 === 0 ? "paid" : "partial",
        notes: i === 0 ? "استلام بعد المغرب" : null,
        createdAt: created,
        confirmedAt: confirmed ? created : null,
      })
      .returning();
    const order = rows[0];
    orderRows.push(order);

    await db.insert(t.orderItems).values(
      items.map(({ book, qty, sheets, unit, k }) => ({
        orderId: order.id,
        bookId: book.id,
        partId: null,
        label: book.title,
        subject: subjectRows.find((s) => s.id === book.subjectId)?.name ?? null,
        teacher: teacherRows.find((tt) => tt.id === book.teacherId)?.name ?? null,
        qty,
        sheets,
        mode: book.colorPrint ? "color" : "bw",
        binding: sheets <= 40 ? "small" : sheets <= 80 ? "medium" : "large",
        unitPrice: String(unit),
        lineTotal: String(unit * qty),
      })),
    );

    if (confirmed) {
      await db.insert(t.sales).values({
        orderId: order.id,
        amount: String(total),
        discount: String(discount),
        materialCost: String(material),
        grossProfit: String(total - material),
        createdAt: created,
      });
    }
  }

  // ── Printing operations ───────────────────────────────────────────────
  const opStatuses = ["completed", "confirmed", "opened", "prepared", "completed", "cancelled"];
  const opValues = opStatuses.map((status, i) => {
    const book = bookRows[(i * 2) % bookRows.length];
    const sheets = Math.ceil((book.pageCount ?? 0) / 2);
    const created = new Date(Date.now() - i * 64000000);
    return {
      bookId: book.id,
      partId: null,
      label: book.title,
      pages: book.pageCount ?? 0,
      sheets,
      mode: book.colorPrint ? "color" : "bw",
      binding: sheets <= 40 ? "small" : sheets <= 80 ? "medium" : "large",
      cost: String(Math.round(sheets * (book.colorPrint ? 2.2 : 0.8) + 15)),
      status,
      printer: status === "prepared" || status === "opened" ? null : "HP LaserJet Pro M404dn",
      notes: status === "opened" ? "فُتح الملف في Foxit — لم يتم تأكيد الطباعة بعد" : null,
      createdAt: created,
      confirmedAt: status === "completed" ? created : null,
    };
  });
  await db.insert(t.printingOperations).values(opValues);

  // ── Settings & logs ───────────────────────────────────────────────────
  await put("seeded", true);
  await put("library", LIBRARY_DEFAULTS);
  await put("pricing", DEFAULT_PRICING satisfies PricingConfig);
  await put("printing", PRINTING_DEFAULTS);
  await put("backup", BACKUP_DEFAULTS);
  await put("theme", "dark");

  await db.insert(t.activityLogs).values([
    { action: "seed", entity: "database", detail: "تهيئة البيانات الأولية للمكتبة" },
    { action: "import", entity: "book", detail: `استيراد ${bookRows.length} كتاب` },
    { action: "pricing", entity: "settings", detail: "تحديث إعدادات محرك التسعير" },
  ]);
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const rows = await db.select().from(t.settings).where(eq(t.settings.key, key)).limit(1);
  if (!rows.length) return fallback;
  try {
    return JSON.parse(rows[0].value) as T;
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: unknown) {
  await put(key, value);
}
