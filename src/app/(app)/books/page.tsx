"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Eye,
  ShoppingCart,
  Pencil,
  Scissors,
  FileUp,
  Star,
  Search,
  Plus,
  Trash2,
  BookOpen,
} from "lucide-react";
import { useApp, egp, dateAr } from "@/lib/store";
import { Band, Badge, Modal, Field, Spinner, Empty, StatusPill } from "@/components/ui";
import { calcPrice, type PricingConfig, BINDING_LABELS, MODE_LABELS } from "@/lib/pricing";
import { firstPageThumb, pageCountOf } from "@/lib/pdfkit";

const COVERS = ["/images/cover-a.jpg", "/images/cover-b.jpg", "/images/cover-c.jpg"];

type BookRow = any;

export default function BooksPage() {
  return (
    <Suspense fallback={<Spinner label="جارٍ تحميل المكتبة…" />}>
      <BooksInner />
    </Suspense>
  );
}

function BooksInner() {
  const { data, loading, action, refresh, addToBasket, toast } = useApp();
  const router = useRouter();
  const params = useSearchParams();

  const [q, setQ] = useState("");
  const [stage, setStage] = useState(0);
  const [grade, setGrade] = useState(0);
  const [subject, setSubject] = useState(0);
  const [teacher, setTeacher] = useState(0);
  const [favOnly, setFavOnly] = useState(false);
  const [editing, setEditing] = useState<BookRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [preview, setPreview] = useState<BookRow | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceFor = useRef<number | null>(null);

  useEffect(() => {
    if (params.get("new") === "1") setCreating(true);
  }, [params]);

  const grades = useMemo(() => (data?.grades ?? []).filter((g: any) => !stage || g.stageId === stage), [data, stage]);
  const subjects = useMemo(() => (data?.subjects ?? []).filter((s: any) => !stage || s.stageId === stage), [data, stage]);

  const books: BookRow[] = useMemo(() => {
    const list: BookRow[] = data?.books ?? [];
    return list.filter((b) => {
      if (stage && b.stageId !== stage) return false;
      if (grade && b.gradeId !== grade) return false;
      if (subject && b.subjectId !== subject) return false;
      if (teacher && b.teacherId !== teacher) return false;
      if (favOnly && !b.favorite) return false;
      if (q.trim()) {
        const hay = `${b.title} ${b.teacherName} ${b.subjectName} ${b.gradeName} ${b.description ?? ""}`.toLowerCase();
        if (!hay.includes(q.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [data, stage, grade, subject, teacher, favOnly, q]);

  const pricing: PricingConfig = data?.pricing;

  const priceOf = (b: BookRow) =>
    calcPrice({
      pages: b.pageCount ?? 0,
      mode: b.colorPrint ? "color" : "bw",
      duplex: true,
      config: pricing,
    });

  const openReplace = (b: BookRow) => {
    replaceFor.current = b.id;
    fileRef.current?.click();
  };

  const onReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const id = replaceFor.current;
    e.target.value = "";
    if (!file || !id) return;
    const buf = await file.arrayBuffer();
    const pages = await pageCountOf(buf);
    const thumb = await firstPageThumb(buf);
    const fd = new FormData();
    fd.set("kind", "import");
    fd.set("file", file);
    fd.set("bookId", String(id));
    fd.set("pageCount", String(pages));
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    if (!res.ok) return toast("فشل استبدال الملف", "err");
    if (thumb) {
      const tf = new FormData();
      tf.set("kind", "thumbnail");
      tf.set("bookId", String(id));
      tf.set("data", thumb);
      await fetch("/api/upload", { method: "POST", body: tf });
    }
    await refresh();
    toast(`تم استبدال الملف — النسخة السابقة محفوظة (${pages} صفحة)`, "ok");
  };

  const toggleFav = async (b: BookRow) => {
    await action({ action: "updateBook", id: b.id, favorite: !b.favorite });
    await refresh();
  };

  const addBookToBasket = (b: BookRow) => {
    const p = priceOf(b);
    addToBasket({
      key: `book-${b.id}`,
      bookId: b.id,
      label: b.title,
      subject: b.subjectName,
      teacher: b.teacherName,
      pages: b.pageCount ?? 0,
      sheets: p.sheets,
      mode: b.colorPrint ? "color" : "bw",
      duplex: true,
      binding: p.bindingKey,
      plastic: 0,
      cardboard: 0,
      staple: false,
      qty: 1,
      discountPct: 0,
      unitPrice: p.total,
      lineTotal: p.total,
    });
    toast(`أُضيف «${b.title}» إلى الكتيّب — ${egp(p.total)} ج.م`, "ok");
  };

  if (loading) return <Spinner label="جارٍ تحميل المكتبة…" />;

  return (
    <div className="pb-10">
      <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={onReplaceFile} />

      <section className="card overflow-hidden">
        <Band idx="٠٢" title="إدارة الكتب" sub={`LIBRARY · ${books.length} كتاب معروض من ${data?.books?.length ?? 0}`}>
          <button className="btn btn-primary btn-sm" onClick={() => setCreating(true)}>
            <Plus size={14} /> كتاب جديد
          </button>
        </Band>

        {/* filters */}
        <div className="px-4 py-3 grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-2.5" style={{ borderBottom: "1px solid var(--line)" }}>
          <div className="relative md:col-span-2">
            <Search size={15} className="absolute top-1/2 -translate-y-1/2 start-2.5" style={{ color: "var(--muted)" }} />
            <input
              data-global-search
              className="field"
              style={{ paddingInlineStart: 30 }}
              placeholder="ابحث بالعنوان أو المعلم أو المادة…  (Ctrl+F)"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select className="field" value={stage} onChange={(e) => { setStage(Number(e.target.value)); setGrade(0); setSubject(0); }}>
            <option value={0}>كل المراحل</option>
            {(data?.stages ?? []).map((s: any) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select className="field" value={grade} onChange={(e) => setGrade(Number(e.target.value))}>
            <option value={0}>كل الصفوف</option>
            {grades.map((g: any) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
          <select className="field" value={subject} onChange={(e) => setSubject(Number(e.target.value))}>
            <option value={0}>كل المواد</option>
            {subjects.map((s: any) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select className="field" value={teacher} onChange={(e) => setTeacher(Number(e.target.value))}>
            <option value={0}>كل المعلمين</option>
            {(data?.teachers ?? []).map((t: any) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        <div className="px-4 py-2 flex items-center gap-2 flex-wrap">
          <button className={`btn btn-sm ${favOnly ? "btn-accent" : ""}`} onClick={() => setFavOnly((v) => !v)}>
            <Star size={13} /> المفضلة فقط
          </button>
          <Badge tone="blue">المرحلة ← الصف ← المادة ← المعلم ← الكتاب ← الأجزاء</Badge>
          <span className="stamp ms-auto">SHEETS ≠ PAGES · الأوراق المادية تختلف عن صفحات PDF</span>
        </div>
      </section>

      {/* hierarchy ribbon */}
      <div className="mt-4 flex items-center gap-2 flex-wrap text-[12.5px]" style={{ color: "var(--muted)" }}>
        <BookOpen size={14} style={{ color: "var(--accent)" }} />
        <span>المسار:</span>
        <span className="font-bold" style={{ color: "var(--text)" }}>
          {stage ? data?.stages?.find((s: any) => s.id === stage)?.name : "كل المراحل"}
        </span>
        {grade ? (
          <>
            <span>←</span>
            <span className="font-bold" style={{ color: "var(--text)" }}>
              {data?.grades?.find((g: any) => g.id === grade)?.name}
            </span>
          </>
        ) : null}
        {subject ? (
          <>
            <span>←</span>
            <span className="font-bold" style={{ color: "var(--text)" }}>
              {data?.subjects?.find((s: any) => s.id === subject)?.name}
            </span>
          </>
        ) : null}
      </div>

      {/* cards */}
      {books.length ? (
        <div className="mt-4 grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(238px, 1fr))" }}>
          {books.map((b, i) => {
            const p = priceOf(b);
            return (
              <article key={b.id} className="ticket group flex flex-col" style={{ animation: `rise .3s ${Math.min(i * 0.03, 0.3)}s both` }}>
                <div className="relative overflow-hidden" style={{ aspectRatio: "3/4", background: "var(--card-2)" }}>
                  <img
                    src={b.thumbnail || b.cover || COVERS[i % 3]}
                    alt={b.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    onError={(e) => ((e.currentTarget as HTMLImageElement).src = COVERS[i % 3])}
                  />
                  <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(17,24,39,.15) 0%, rgba(17,24,39,.05) 45%, rgba(17,24,39,.92) 100%)" }} />
                  <button
                    className="absolute top-2 end-2 h-7 w-7 grid place-items-center rounded-[3px]"
                    style={{ background: "rgba(17,24,39,.72)", color: b.favorite ? "var(--accent)" : "#cbd5e1" }}
                    onClick={() => toggleFav(b)}
                    title="مفضلة"
                  >
                    <Star size={14} fill={b.favorite ? "var(--accent)" : "none"} />
                  </button>
                  <div className="absolute top-2 start-2 flex flex-col gap-1 items-start">
                    <Badge tone="amber">{b.academicYear}</Badge>
                    {b.booklet ? <Badge tone="blue">كتيّب</Badge> : null}
                  </div>
                  <div className="absolute inset-x-2 bottom-2">
                    <p className="text-white font-extrabold text-[13.5px] leading-snug line-clamp-2">{b.title}</p>
                    <p className="text-[11.5px] mt-0.5" style={{ color: "#cbd5e1" }}>
                      {b.teacherName} · {b.subjectName}
                    </p>
                  </div>
                </div>

                <div className="p-3 flex flex-col gap-2 flex-1">
                  <div className="flex flex-wrap gap-1">
                    <Badge tone={b.solved ? "green" : ""}>{b.solved ? "محلول" : "غير محلول"}</Badge>
                    <Badge tone={b.colorPrint ? "amber" : ""}>{b.colorPrint ? "ملوّن" : "أبيض وأسود"}</Badge>
                    <Badge>{b.gradeName}</Badge>
                  </div>

                  {b.printNotes ? (
                    <p className="text-[11.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
                      📌 {b.printNotes}
                    </p>
                  ) : null}

                  <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11.5px] mt-auto" style={{ borderTop: "1px dashed var(--line)", paddingTop: 8 }}>
                    <span style={{ color: "var(--muted)" }}>صفحات PDF</span>
                    <span className="mono font-bold text-end">{b.pageCount ?? 0}</span>
                    <span style={{ color: "var(--muted)" }}>أوراق مادية</span>
                    <span className="mono font-bold text-end" style={{ color: "var(--primary)" }}>{p.sheets}</span>
                    <span style={{ color: "var(--muted)" }}>التجليد المقترح</span>
                    <span className="font-bold text-end text-[11.5px]">{p.suggestedBinding}</span>
                    <span style={{ color: "var(--muted)" }}>السعر المحسوب</span>
                    <span className="mono font-bold text-end" style={{ color: "var(--accent)", fontSize: 14 }}>
                      {b.fixedPrice ? egp(Number(b.fixedPrice)) : egp(p.total)}
                    </span>
                    <span style={{ color: "var(--muted)" }}>مرات الطباعة</span>
                    <span className="mono font-bold text-end">{b.printCount ?? 0}</span>
                  </div>

                  <div className="grid grid-cols-6 gap-1">
                    <button className="btn btn-sm" title="معاينة" onClick={() => setPreview(b)}>
                      <Eye size={14} />
                    </button>
                    <button className="btn btn-sm" title="إضافة للكتيّب" onClick={() => addBookToBasket(b)}>
                      <ShoppingCart size={14} />
                    </button>
                    <button className="btn btn-sm" title="تعديل" onClick={() => setEditing(b)}>
                      <Pencil size={14} />
                    </button>
                    <button className="btn btn-sm" title="تقطيع" onClick={() => router.push(`/pdf?split=${b.id}`)}>
                      <Scissors size={14} />
                    </button>
                    <button className="btn btn-sm" title="استبدال PDF" onClick={() => openReplace(b)}>
                      <FileUp size={14} />
                    </button>
                    <button
                      className="btn btn-sm"
                      title="حذف"
                      onClick={async () => {
                        try {
                          await action({ action: "deleteBook", id: b.id });
                          await refresh();
                          toast("تم حذف الكتاب", "ok");
                        } catch (e) {
                          toast(e instanceof Error ? e.message : "تعذّر الحذف", "err");
                        }
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-4">
          <Empty
            title="لا توجد كتب مطابقة"
            hint="غيّر عوامل التصفية أو أضف كتاباً جديداً"
            action={
              <button className="btn btn-accent" onClick={() => setCreating(true)}>
                <Plus size={14} /> إضافة كتاب
              </button>
            }
          />
        </div>
      )}

      <BookForm
        open={creating || !!editing}
        book={editing}
        data={data}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSaved={async () => {
          setCreating(false);
          setEditing(null);
          await refresh();
        }}
      />

      <BookPreview book={preview} data={data} pricing={pricing} onClose={() => setPreview(null)} onAdd={addBookToBasket} />
    </div>
  );
}

/* ── create / edit ─────────────────────────────────────────── */

function BookForm({ open, book, data, onClose, onSaved }: any) {
  const { action, toast } = useApp();
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      book
        ? { ...book }
        : {
            title: "",
            stageId: data?.stages?.[2]?.id ?? data?.stages?.[0]?.id ?? 1,
            gradeId: 0,
            subjectId: 0,
            teacherId: data?.teachers?.[0]?.id ?? 1,
            academicYear: data?.library?.academicYear ?? "2025/2026",
            solved: false,
            colorPrint: false,
            booklet: false,
            description: "",
            printNotes: "",
            fixedPrice: "",
            cover: COVERS[0],
          },
    );
  }, [open, book, data]);

  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const grades = (data?.grades ?? []).filter((g: any) => g.stageId === Number(form.stageId));
  const subjects = (data?.subjects ?? []).filter((s: any) => s.stageId === Number(form.stageId));

  const save = async () => {
    if (!form.title?.trim()) return toast("عنوان الكتاب مطلوب", "err");
    setSaving(true);
    try {
      if (book) await action({ action: "updateBook", ...form, id: book.id });
      else await action({ action: "createBook", ...form });
      await onSaved();
      toast(book ? "تم حفظ التعديلات" : "تمت إضافة الكتاب", "ok");
    } catch (e) {
      toast(e instanceof Error ? e.message : "فشل الحفظ", "err");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={book ? "تعديل بيانات الكتاب" : "إضافة كتاب جديد"}
      sub="BOOK RECORD · البيانات الأكاديمية وشروط الطباعة"
      footer={
        <>
          <span className="stamp">CTRL+ENTER للحفظ</span>
          <button className="btn ms-auto" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            {saving ? "جارٍ الحفظ…" : "حفظ الكتاب"}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="عنوان الكتاب" latin="TITLE" className="sm:col-span-2">
          <input className="field" value={form.title ?? ""} onChange={(e) => set("title", e.target.value)} placeholder="مثال: الرياضيات — الجزء الأول" />
        </Field>
        <Field label="المرحلة التعليمية" latin="STAGE">
          <select className="field" value={form.stageId ?? 0} onChange={(e) => set("stageId", Number(e.target.value))}>
            {(data?.stages ?? []).map((s: any) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </Field>
        <Field label="الصف" latin="GRADE">
          <select className="field" value={form.gradeId ?? 0} onChange={(e) => set("gradeId", Number(e.target.value))}>
            <option value={0}>— اختر الصف —</option>
            {grades.map((g: any) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </Field>
        <Field label="المادة" latin="SUBJECT">
          <select className="field" value={form.subjectId ?? 0} onChange={(e) => set("subjectId", Number(e.target.value))}>
            <option value={0}>— اختر المادة —</option>
            {subjects.map((s: any) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </Field>
        <Field label="المعلّم" latin="TEACHER">
          <select className="field" value={form.teacherId ?? 0} onChange={(e) => set("teacherId", Number(e.target.value))}>
            {(data?.teachers ?? []).map((t: any) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </Field>
        <Field label="العام الدراسي" latin="YEAR">
          <input className="field mono" value={form.academicYear ?? ""} onChange={(e) => set("academicYear", e.target.value)} />
        </Field>
        <Field label="سعر ثابت (اختياري)" latin="FIXED PRICE EGP">
          <input className="field mono" type="number" min={0} value={form.fixedPrice ?? ""} onChange={(e) => set("fixedPrice", e.target.value)} placeholder="يُحسب تلقائياً" />
        </Field>

        <div className="sm:col-span-2 flex flex-wrap gap-4 py-1">
          {[
            ["solved", "محلول"],
            ["colorPrint", "طباعة ملوّنة"],
            ["booklet", "كتيّب داخلي"],
          ].map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 text-[13px] font-semibold cursor-pointer">
              <input type="checkbox" checked={!!form[k]} onChange={(e) => set(k, e.target.checked)} style={{ accentColor: "var(--primary)", width: 15, height: 15 }} />
              {label}
            </label>
          ))}
        </div>

        <Field label="وصف الكتاب" latin="DESCRIPTION" className="sm:col-span-2">
          <textarea className="field" rows={2} value={form.description ?? ""} onChange={(e) => set("description", e.target.value)} />
        </Field>
        <Field label="ملاحظات الطباعة الخاصة" latin="PRINT NOTES" className="sm:col-span-2">
          <textarea className="field" rows={2} value={form.printNotes ?? ""} onChange={(e) => set("printNotes", e.target.value)} placeholder="مثال: ورق 70 جم، وجهان، تجليد صغير" />
        </Field>
        <Field label="صورة الغلاف" latin="COVER" className="sm:col-span-2">
          <div className="flex gap-2">
            {COVERS.map((c) => (
              <button
                key={c}
                onClick={() => set("cover", c)}
                className="h-16 w-12 overflow-hidden rounded-[3px]"
                style={{ outline: form.cover === c ? "2px solid var(--accent)" : "1px solid var(--line)" }}
              >
                <img src={c} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  );
}

/* ── preview + price breakdown ─────────────────────────────── */

function BookPreview({ book, data, pricing, onClose, onAdd }: any) {
  if (!book) return null;
  const p = calcPrice({ pages: book.pageCount ?? 0, mode: book.colorPrint ? "color" : "bw", duplex: true, config: pricing });
  const rows: [string, number][] = [
    [`طباعة ${MODE_LABELS[book.colorPrint ? "color" : "bw"]} · ${book.pageCount ?? 0} صفحة × ${p.rate}`, p.printCost],
    [`${p.suggestedBinding} (${p.sheets} ورقة)`, p.bindingCost],
    ["أغلفة وتشطيبات", p.coverCost + p.stapleCost],
  ];

  return (
    <Modal open={!!book} onClose={onClose} title={book.title} sub={`${book.stageName} · ${book.gradeName} · ${book.subjectName}`} width={860}>
      <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-5">
        <div>
          <div className="overflow-hidden rounded-[3px]" style={{ border: "1px solid var(--line)", aspectRatio: "3/4" }}>
            <img src={book.thumbnail || book.cover || COVERS[0]} alt="" className="w-full h-full object-cover" />
          </div>
          <div className="flex flex-wrap gap-1 mt-2">
            <Badge tone="amber">{book.academicYear}</Badge>
            <Badge tone={book.solved ? "green" : ""}>{book.solved ? "محلول" : "غير محلول"}</Badge>
            <Badge tone={book.colorPrint ? "amber" : ""}>{MODE_LABELS[book.colorPrint ? "color" : "bw"]}</Badge>
            <Badge tone="blue">{BINDING_LABELS[p.bindingKey]}</Badge>
          </div>
          <p className="stamp mt-3">FILE</p>
          <p className="text-[12px] mono truncate" title={book.fileName ?? ""}>
            {book.fileName ?? "لم يتم استيراد ملف بعد"}
          </p>
          <p className="stamp mt-2">DATES</p>
          <p className="text-[12px]">
            أُضيف {dateAr(book.createdAt)} · حُدّث {dateAr(book.updatedAt)}
          </p>
        </div>

        <div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              ["صفحات PDF", book.pageCount ?? 0],
              ["أوراق مادية", p.sheets],
              ["مرات الطباعة", book.printCount ?? 0],
              ["الأجزاء", book.parts?.length ?? 0],
            ].map(([l, v]) => (
              <div key={l as string} className="p-2.5" style={{ background: "var(--card-2)", border: "1px solid var(--line)", borderRadius: 3 }}>
                <div className="mono text-[19px] font-extrabold">{v as number}</div>
                <div className="stamp">{l as string}</div>
              </div>
            ))}
          </div>

          <p className="mt-3 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
            {book.description ?? "لا يوجد وصف."}
          </p>
          {book.printNotes ? (
            <p className="mt-2 text-[12.5px] p-2.5" style={{ background: "rgba(245,158,11,.1)", border: "1px solid rgba(245,158,11,.35)", borderRadius: 3 }}>
              📌 {book.printNotes}
            </p>
          ) : null}

          <p className="stamp mt-4 mb-1.5">COST BREAKDOWN · تفصيل التكلفة</p>
          <div style={{ border: "1px solid var(--line)", borderRadius: 3 }}>
            <table className="ledger">
              <tbody>
                {rows.map(([label, value]) => (
                  <tr key={label}>
                    <td>{label}</td>
                    <td className="mono text-end">{egp(value)}</td>
                  </tr>
                ))}
                <tr>
                  <td className="font-extrabold">الإجمالي (تقديري)</td>
                  <td className="mono text-end font-extrabold" style={{ color: "var(--accent)", fontSize: 15 }}>
                    {egp(book.fixedPrice ? Number(book.fixedPrice) : p.total)} ج.م
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {book.parts?.length ? (
            <>
              <p className="stamp mt-4 mb-1.5">PARTS · الأجزاء</p>
              <div className="flex flex-col gap-1.5">
                {book.parts.map((pt: any) => (
                  <div key={pt.id} className="flex items-center gap-2 text-[12.5px] p-2" style={{ border: "1px solid var(--line)", borderRadius: 3 }}>
                    <span className="font-bold">{pt.name}</span>
                    <span className="mono" style={{ color: "var(--muted)" }}>
                      ص {pt.startPage}–{pt.endPage} · {pt.pageCount} صفحة · {pt.sheets} ورقة
                    </span>
                    <span className="ms-auto">
                      <Badge tone="blue">{BINDING_LABELS[pt.binding] ?? pt.binding}</Badge>
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : null}

          <div className="flex gap-2 mt-4 flex-wrap">
            <button className="btn btn-primary" onClick={() => onAdd(book)}>
              <ShoppingCart size={14} /> إضافة للكتيّب
            </button>
            <button className="btn" onClick={onClose}>إغلاق</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
