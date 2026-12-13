"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Upload,
  Scissors,
  Eye,
  Download,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  FileText,
  AlertTriangle,
  ShoppingCart,
} from "lucide-react";
import { useApp, egp } from "@/lib/store";
import { Band, Badge, Spinner, Empty, Field } from "@/components/ui";
import { calcPrice, computeSheets, BINDING_LABELS, MODE_LABELS, type PricingConfig } from "@/lib/pricing";
import {
  loadPdf,
  pageCountOf,
  firstPageThumb,
  renderPage,
  validatePlan,
  buildParts,
  makeCover,
  downloadBlob,
  type PartSpec,
} from "@/lib/pdfkit";

type Tab = "import" | "split" | "view";
type Source = { name: string; buf: ArrayBuffer; pages: number; bookId?: number; path?: string };

type PartRow = PartSpec & {
  binding: string;
  mode: "bw" | "color";
  duplex: boolean;
  notes: string;
  price: string;
};

const PALETTE = ["#3B82F6", "#F59E0B", "#22C55E", "#A855F7", "#EC4899", "#06B6D4", "#EF4444", "#84CC16"];

export default function PdfPage() {
  return (
    <Suspense fallback={<Spinner label="جارٍ تجهيز استوديو PDF…" />}>
      <PdfInner />
    </Suspense>
  );
}

function PdfInner() {
  const { data, loading, action, refresh, addToBasket, toast, setBasketOpen } = useApp();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>("split");

  useEffect(() => {
    if (params.get("import") === "1") setTab("import");
    if (params.get("split") === "1") setTab("split");
  }, [params]);

  if (loading) return <Spinner label="جارٍ تجهيز استوديو PDF…" />;

  return (
    <div className="pb-10">
      <section className="card overflow-hidden">
        <Band idx="٠٣" title="استوديو PDF" sub="PDF STUDIO · استيراد · تقطيع · معاينة">
          <div className="flex gap-1.5">
            {(
              [
                ["import", "استيراد", Upload],
                ["split", "تقطيع ذكي", Scissors],
                ["view", "عارض الصفحات", Eye],
              ] as [Tab, string, any][]
            ).map(([k, label, Icon]) => (
              <button
                key={k}
                className={`btn btn-sm ${tab === k ? "btn-primary" : ""}`}
                onClick={() => setTab(k)}
              >
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>
        </Band>
      </section>

      <div className="mt-4">
        {tab === "import" ? <ImportTab /> : tab === "split" ? <SplitTab /> : <ViewerTab />}
      </div>
    </div>
  );
}

/* ─────────────────────────── import ─────────────────────────── */

function ImportTab() {
  const { data, action, refresh, toast } = useApp();
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [defs, setDefs] = useState<any>({});
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!data) return;
    setDefs((d: any) => ({
      stageId: d.stageId ?? data.stages?.[2]?.id ?? 1,
      gradeId: d.gradeId ?? 0,
      subjectId: d.subjectId ?? 0,
      teacherId: d.teacherId ?? data.teachers?.[0]?.id ?? 1,
    }));
  }, [data]);

  const grades = (data?.grades ?? []).filter((g: any) => g.stageId === Number(defs.stageId));
  const subjects = (data?.subjects ?? []).filter((s: any) => s.stageId === Number(defs.stageId));

  const handleFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.name.toLowerCase().endsWith(".pdf") || f.type === "application/pdf");
    if (!list.length) return toast("لا توجد ملفات PDF صالحة", "err");
    setBusy(true);
    for (const file of list) {
      const dup = (data?.books ?? []).find((b: any) => b.fileName === file.name);
      if (dup) {
        setLog((l) => [`⛔ مكرر: ${file.name} مسجّل مسبقاً ككتاب «${dup.title}»`, ...l]);
        continue;
      }
      try {
        const buf = await file.arrayBuffer();
        const pages = await pageCountOf(buf);
        if (!pages) {
          setLog((l) => [`⛔ ملف تالف أو محمي: ${file.name}`, ...l]);
          continue;
        }
        const thumb = await firstPageThumb(buf);
        const title = file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim();
        const book = await action({
          action: "createBook",
          title,
          stageId: Number(defs.stageId),
          gradeId: Number(defs.gradeId) || (grades[0]?.id ?? 1),
          subjectId: Number(defs.subjectId) || (subjects[0]?.id ?? 1),
          teacherId: Number(defs.teacherId),
          academicYear: data?.library?.academicYear,
          description: `مُستورد من ملف ${file.name}`,
          pageCount: pages,
          cover: ["/images/cover-a.jpg", "/images/cover-b.jpg", "/images/cover-c.jpg"][Math.floor(Math.random() * 3)],
        });
        const fd = new FormData();
        fd.set("kind", "import");
        fd.set("file", file);
        fd.set("bookId", String(book.id));
        fd.set("pageCount", String(pages));
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        if (!res.ok) throw new Error("فشل حفظ الملف");
        if (thumb) {
          const tf = new FormData();
          tf.set("kind", "thumbnail");
          tf.set("bookId", String(book.id));
          tf.set("data", thumb);
          await fetch("/api/upload", { method: "POST", body: tf });
        }
        setLog((l) => [`✅ ${file.name} — ${pages} صفحة — تم الاستيراد`, ...l]);
      } catch (e) {
        setLog((l) => [`⛔ ${file.name}: ${e instanceof Error ? e.message : "خطأ"}`, ...l]);
      }
    }
    await refresh();
    setBusy(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4">
      <section className="card overflow-hidden">
        <Band idx="A" title="استيراد ملفات PDF" sub="SINGLE · MULTIPLE · DRAG & DROP">
          <span className="stamp">CTRL+O</span>
        </Band>
        <div className="p-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              handleFiles(e.dataTransfer.files);
            }}
            onClick={() => inputRef.current?.click()}
            className="cursor-pointer flex flex-col items-center justify-center text-center py-14 px-6 rounded-[4px] transition-colors"
            style={{
              border: `2px dashed ${drag ? "var(--accent)" : "var(--line-strong)"}`,
              background: drag ? "rgba(245,158,11,.08)" : "var(--card-2)",
            }}
          >
            <Upload size={30} style={{ color: drag ? "var(--accent)" : "var(--primary)" }} />
            <p className="mt-3 text-[14.5px] font-extrabold">أفلت ملفات PDF هنا أو اضغط للاختيار</p>
            <p className="text-[12.5px] mt-1" style={{ color: "var(--muted)" }}>
              يُستخرج عدد الصفحات ويُولَّد غلاف مصغّر تلقائياً من الصفحة الأولى — مع كشف الملفات المكررة.
            </p>
            {busy ? <p className="mt-3 text-[12.5px] font-bold" style={{ color: "var(--accent)" }}>جارٍ المعالجة…</p> : null}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) handleFiles(e.target.files);
              e.target.value = "";
            }}
          />

          {log.length ? (
            <div className="mt-4 p-3 rounded-[3px] scroll" style={{ background: "var(--card-2)", border: "1px solid var(--line)", maxHeight: 220 }}>
              {line50(log)}
            </div>
          ) : null}
        </div>
      </section>

      <section className="card overflow-hidden">
        <Band idx="B" title="البيانات الأكاديمية" sub="DEFAULT METADATA" />
        <div className="p-4 grid grid-cols-1 gap-3">
          <Field label="المرحلة" latin="STAGE">
            <select className="field" value={defs.stageId ?? 0} onChange={(e) => setDefs((d: any) => ({ ...d, stageId: Number(e.target.value), gradeId: 0, subjectId: 0 }))}>
              {(data?.stages ?? []).map((s: any) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
          <Field label="الصف" latin="GRADE">
            <select className="field" value={defs.gradeId ?? 0} onChange={(e) => setDefs((d: any) => ({ ...d, gradeId: Number(e.target.value) }))}>
              <option value={0}>— اختر —</option>
              {grades.map((g: any) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </Field>
          <Field label="المادة" latin="SUBJECT">
            <select className="field" value={defs.subjectId ?? 0} onChange={(e) => setDefs((d: any) => ({ ...d, subjectId: Number(e.target.value) }))}>
              <option value={0}>— اختر —</option>
              {subjects.map((s: any) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
          <Field label="المعلّم" latin="TEACHER">
            <select className="field" value={defs.teacherId ?? 0} onChange={(e) => setDefs((d: any) => ({ ...d, teacherId: Number(e.target.value) }))}>
              {(data?.teachers ?? []).map((t: any) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </Field>
          <p className="text-[11.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            تُحفظ الملفات باسم معرّف فريد داخل مجلد التطبيق، ويُحتفظ بالاسم الأصلي كبيانات وصفية فقط.
          </p>
        </div>
      </section>
    </div>
  );
}

function line50(log: string[]) {
  return log.map((l, i) => (
    <p key={i} className="text-[12px] mono py-0.5" style={{ color: l.startsWith("⛔") ? "var(--red)" : "var(--green)" }}>
      {l}
    </p>
  ));
}

/* ─────────────────────────── splitter ─────────────────────────── */

function SplitTab() {
  const { data, action, refresh, addToBasket, toast, setBasketOpen } = useApp();
  const [source, setSource] = useState<Source | null>(null);
  const [loadingSrc, setLoadingSrc] = useState(false);
  const [parts, setParts] = useState<PartRow[]>([]);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [coverOn, setCoverOn] = useState(false);
  const [mono, setMono] = useState(false);
  const [coverForm, setCoverForm] = useState({ student: "", part: "", teacher: "", subject: "", year: "" });
  const fileRef = useRef<HTMLInputElement>(null);

  const files = useMemo(() => (data?.books ?? []).filter((b: any) => b.filePath), [data]);

  const openBook = async (bookId: number) => {
    const book = (data?.books ?? []).find((b: any) => b.id === bookId);
    if (!book?.filePath) return toast("هذا الكتاب لا يملك ملف PDF بعد", "err");
    setLoadingSrc(true);
    try {
      const res = await fetch(`/api/file/${book.filePath}`);
      if (!res.ok) throw new Error("تعذّر قراءة الملف");
      const buf = await res.arrayBuffer();
      const pages = book.pageCount || (await pageCountOf(buf));
      setSource({ name: book.fileName || book.title, buf, pages, bookId: book.id, path: book.filePath });
      setParts([{ name: `${book.title} — الجزء الأول`, from: 1, to: Math.max(1, Math.ceil(pages / 2)), binding: "small", mode: book.colorPrint ? "color" : "bw", duplex: true, notes: "", price: "" }]);
      setCoverForm((c) => ({ ...c, teacher: book.teacherName, subject: book.subjectName, year: book.academicYear ?? "", part: "" }));
    } catch (e) {
      toast(e instanceof Error ? e.message : "فشلت قراءة الملف", "err");
    } finally {
      setLoadingSrc(false);
    }
  };

  const useFile = async (file: File) => {
    setLoadingSrc(true);
    try {
      const buf = await file.arrayBuffer();
      const pages = await pageCountOf(buf);
      if (!pages) throw new Error("الملف تالف أو محمي بكلمة مرور");
      setSource({ name: file.name, buf, pages });
      setParts([{ name: "الجزء الأول", from: 1, to: pages, binding: "small", mode: "bw", duplex: true, notes: "", price: "" }]);
      setCoverForm((c) => ({ ...c, part: "", year: data?.library?.academicYear ?? "" }));
      toast(`تم تحميل ${file.name} — ${pages} صفحة`, "ok");
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّر فتح الملف", "err");
    } finally {
      setLoadingSrc(false);
    }
  };

  const issues = useMemo(
    () => (source ? validatePlan(parts, source.pages) : []),
    [parts, source],
  );
  const issueFor = (i: number) => issues.some((x) => x.index === i);
  const uncoveredIssue = issues.find((x) => x.index === -1);

  const setPart = (i: number, patch: Partial<PartRow>) =>
    setParts((p) => p.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  const addPart = () => {
    if (!source) return;
    const last = parts.length ? Math.max(...parts.map((p) => p.to)) : 0;
    const from = Math.min(last + 1, source.pages);
    const to = source.pages;
    if (from > to) return toast("كل الصفحات موزّعة بالفعل", "info");
    setParts((p) => [
      ...p,
      { name: `الجزء ${p.length + 1}`, from, to, binding: to - from + 1 <= 40 ? "small" : "medium", mode: "bw", duplex: true, notes: "", price: "" },
    ]);
  };

  const generate = async () => {
    if (!source) return;
    if (issues.length) return toast("صحّح أخطاء الخطة قبل التوليد", "err");
    setBusy(true);
    try {
      const covers: (string | null)[] = [];
      if (coverOn) {
        for (const p of parts) {
          covers.push(
            await makeCover({
              library: data?.library?.name ?? "ALG-BOOKS",
              phone: data?.library?.phone ?? "",
              student: coverForm.student,
              teacher: coverForm.teacher || source.name,
              subject: coverForm.subject,
              part: p.name,
              year: coverForm.year || data?.library?.academicYear || "",
              mono,
              pages: p.to - p.from + 1,
              mode: MODE_LABELS[p.mode],
            }),
          );
        }
      } else {
        parts.forEach(() => covers.push(null));
      }

      const built = await buildParts(
        source.buf,
        parts.map((p, i) => ({ name: p.name, from: p.from, to: p.to, cover: covers[i] })),
      );
      built.forEach((b, i) => downloadBlob(b.blob, b.name));

      if (source.bookId) {
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          await action({
            action: "createPart",
            bookId: source.bookId,
            name: p.name,
            startPage: p.from,
            endPage: p.to,
            binding: p.binding,
            mode: p.mode,
            duplex: p.duplex,
            notes: p.notes || null,
            customPrice: p.price || null,
            pageCount: built[i].pages,
            sheets: computeSheets(p.to - p.from + 1, p.duplex),
            sortOrder: i,
          });
        }
        await refresh();
      }
      toast(`تم توليد ${built.length} ملف PDF وتنزيلها${source.bookId ? " وحفظ الأجزاء في قاعدة البيانات" : ""}`, "ok");
    } catch (e) {
      toast(e instanceof Error ? e.message : "فشل توليد الأجزاء", "err");
    } finally {
      setBusy(false);
    };
  };

  const addAllToBasket = () => {
    if (!source) return;
    parts.forEach((p, i) => {
      const price = p.price
        ? Number(p.price)
        : calcPrice({
            pages: p.to - p.from + 1,
            mode: p.mode,
            duplex: p.duplex,
            bindingKey: p.binding,
            config: data?.pricing as PricingConfig,
          }).total;
      const sheets = computeSheets(p.to - p.from + 1, p.duplex);
      addToBasket({
        key: `part-${source.bookId ?? source.name}-${i}`,
        bookId: source.bookId,
        partId: null,
        label: p.name,
        subject: coverForm.subject,
        teacher: coverForm.teacher,
        pages: p.to - p.from + 1,
        sheets,
        mode: p.mode,
        duplex: p.duplex,
        binding: p.binding,
        plastic: 0,
        cardboard: 0,
        staple: false,
        qty: 1,
        discountPct: 0,
        unitPrice: price,
        lineTotal: price,
      });
    });
    toast("أُضيفت الأجزاء إلى الكتيّب", "ok");
    setBasketOpen(true);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-4">
      {/* source panel */}
      <div className="flex flex-col gap-4">
        <section className="card overflow-hidden">
          <Band idx="A" title="الملف المصدر" sub="SOURCE PDF" />
          <div className="p-3">
            <select className="field mb-2" value="" onChange={(e) => e.target.value && openBook(Number(e.target.value))}>
              <option value="">— اختر كتاباً بملف —</option>
              {files.map((b: any) => (
                <option key={b.id} value={b.id}>
                  {b.title} ({b.pageCount} ص)
                </option>
              ))}
            </select>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                const f = e.dataTransfer.files?.[0];
                if (f) useFile(f);
              }}
              onClick={() => fileRef.current?.click()}
              className="cursor-pointer text-center py-6 px-3 rounded-[3px]"
              style={{ border: `2px dashed ${drag ? "var(--accent)" : "var(--line-strong)"}`, background: "var(--card-2)" }}
            >
              <FileText size={22} style={{ color: "var(--primary)" }} />
              <p className="text-[12.5px] font-bold mt-1.5">أفلت ملف PDF أو اضغط للاختيار</p>
              <p className="stamp mt-1">LOCAL · لا يتم رفعه لأي خادم خارجي</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) useFile(f);
                e.target.value = "";
              }}
            />
            {loadingSrc ? <Spinner label="قراءة الملف…" /> : null}
            {source ? (
              <div className="mt-3 p-2.5 rounded-[3px]" style={{ background: "var(--card-2)", border: "1px solid var(--line)" }}>
                <p className="text-[12.5px] font-bold truncate">{source.name}</p>
                <p className="stamp mt-1">{source.pages} PAGES · {source.bookId ? `BOOK #${source.bookId}` : "ملف مؤقت"}</p>
              </div>
            ) : null}
          </div>
        </section>

        <section className="card overflow-hidden">
          <Band idx="B" title="الغلاف المخصص" sub="CUSTOM LIBRARY COVER" />
          <div className="p-3 flex flex-col gap-2.5">
            <label className="flex items-center gap-2 text-[13px] font-bold cursor-pointer">
              <input type="checkbox" checked={coverOn} onChange={(e) => setCoverOn(e.target.checked)} style={{ accentColor: "var(--primary)", width: 15, height: 15 }} />
              إرفاق غلاف مكتبي قبل كل جزء
            </label>
            {coverOn ? (
              <>
                <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                  <input type="checkbox" checked={mono} onChange={(e) => setMono(e.target.checked)} style={{ accentColor: "var(--primary)", width: 15, height: 15 }} />
                  غلاف أحادي اللون (أبيض وأسود)
                </label>
                <Field label="اسم الطالب" latin="STUDENT">
                  <input className="field" value={coverForm.student} onChange={(e) => setCoverForm((c) => ({ ...c, student: e.target.value }))} placeholder="اختياري" />
                </Field>
                <Field label="المعلّم" latin="TEACHER">
                  <input className="field" value={coverForm.teacher} onChange={(e) => setCoverForm((c) => ({ ...c, teacher: e.target.value }))} />
                </Field>
                <Field label="المادة" latin="SUBJECT">
                  <input className="field" value={coverForm.subject} onChange={(e) => setCoverForm((c) => ({ ...c, subject: e.target.value }))} />
                </Field>
                <Field label="العام الدراسي" latin="YEAR">
                  <input className="field mono" value={coverForm.year} onChange={(e) => setCoverForm((c) => ({ ...c, year: e.target.value }))} />
                </Field>
                <p className="text-[11.5px]" style={{ color: "var(--muted)" }}>
                  اسم المكتبة والتليفون يُؤخذان من الإعدادات: {data?.library?.name} · {data?.library?.phone}
                </p>
              </>
            ) : null}
          </div>
        </section>
      </div>

      {/* plan + ribbon */}
      <div className="flex flex-col gap-4">
        <section className="card overflow-hidden">
          <Band idx="C" title="خطة التقطيع" sub="LIVE SPLITTING PLAN">
            <button className="btn btn-sm" onClick={addPart} disabled={!source}>
              <Plus size={13} /> جزء جديد
            </button>
            <button className="btn btn-sm btn-accent" onClick={generate} disabled={!source || busy || issues.length > 0}>
              <Download size={13} /> {busy ? "جارٍ التوليد…" : "توليد ملفات الأجزاء"}
            </button>
            <button className="btn btn-sm" onClick={addAllToBasket} disabled={!source || !parts.length}>
              <ShoppingCart size={13} /> إضافة للكتيّب
            </button>
          </Band>

          {!source ? (
            <div className="p-4">
              <Empty title="لم يتم اختيار ملف بعد" hint="اختر كتاباً بملف PDF أو أفلت ملفاً لبدء التقطيع" />
            </div>
          ) : (
            <div className="p-4">
              {/* THE RIBBON */}
              <div className="mb-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="stamp">SPLIT RIBBON · شريط التقطيع</span>
                  <span className="stamp ms-auto">{source.pages} صفحة</span>
                </div>
                <div className="flex gap-[2px] flex-wrap p-2 rounded-[3px]" style={{ background: "var(--card-2)", border: "1px solid var(--line)" }}>
                  {Array.from({ length: source.pages }, (_, i) => i + 1).map((n) => {
                    const owners = parts.filter((p) => n >= p.from && n <= p.to);
                    const overlap = owners.length > 1;
                    const color = owners.length ? PALETTE[parts.indexOf(owners[0]) % PALETTE.length] : "transparent";
                    const bad = owners.some((p) => issueFor(parts.indexOf(p)));
                    return (
                      <span
                        key={n}
                        title={`صفحة ${n}${owners.length ? ` — ${owners.map((o) => o.name).join("، ")}` : " — غير موزّعة"}`}
                        className="mono"
                        style={{
                          width: source.pages > 200 ? 11 : source.pages > 100 ? 14 : 18,
                          height: source.pages > 200 ? 16 : 20,
                          fontSize: 8,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: owners.length ? "#0b1220" : "var(--muted)",
                          background: owners.length ? color : "rgba(148,163,184,.12)",
                          border: overlap || bad ? "1.5px solid var(--red)" : "1px solid transparent",
                          borderRadius: 2,
                          opacity: owners.length ? 1 : 0.75,
                          transition: "background .25s cubic-bezier(.2,.8,.2,1), border-color .2s",
                        }}
                      >
                        {source.pages <= 120 ? n : n % 5 === 0 ? n : ""}
                      </span>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {parts.map((p, i) => (
                    <span key={i} className="badge" style={{ borderColor: PALETTE[i % PALETTE.length], color: "var(--text)" }}>
                      <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: PALETTE[i % PALETTE.length] }} />
                      {p.name} · ص {p.from}–{p.to}
                    </span>
                  ))}
                </div>
              </div>

              {/* validation */}
              {issues.length ? (
                <div className="mb-3 p-2.5 rounded-[3px]" style={{ background: "rgba(239,68,68,.1)", border: "1px solid rgba(239,68,68,.4)" }}>
                  <p className="text-[12.5px] font-extrabold flex items-center gap-1.5" style={{ color: "var(--red)" }}>
                    <AlertTriangle size={14} /> الخطة غير مكتملة
                  </p>
                  {issues.slice(0, 6).map((x, k) => (
                    <p key={k} className="text-[12px] mono mt-0.5" style={{ color: "var(--red)" }}>
                      • {x.message}
                    </p>
                  ))}
                </div>
              ) : source ? (
                <div className="mb-3 p-2.5 rounded-[3px]" style={{ background: "rgba(34,197,94,.09)", border: "1px solid rgba(34,197,94,.35)" }}>
                  <p className="text-[12.5px] font-bold" style={{ color: "var(--green)" }}>
                    ✓ الخطة سليمة — كل الصفحات موزّعة دون تداخل
                  </p>
                </div>
              ) : null}

              {/* parts table */}
              <div className="overflow-x-auto">
                <table className="ledger">
                  <thead>
                    <tr>
                      <th style={{ width: 30 }}>#</th>
                      <th>اسم الجزء</th>
                      <th style={{ width: 90 }}>من صفحة</th>
                      <th style={{ width: 90 }}>إلى صفحة</th>
                      <th style={{ width: 70 }}>صفحات</th>
                      <th style={{ width: 70 }}>أوراق</th>
                      <th style={{ width: 130 }}>التجليد</th>
                      <th style={{ width: 110 }}>اللون</th>
                      <th style={{ width: 90 }}>وجهان</th>
                      <th style={{ width: 100 }}>سعر مخصص</th>
                      <th style={{ width: 44 }} />
                    </tr>
                  </thead>
                  <tbody>
                    {parts.map((p, i) => {
                      const pages = Math.max(0, p.to - p.from + 1);
                      return (
                        <tr key={i} style={issueFor(i) ? { background: "rgba(239,68,68,.08)" } : undefined}>
                          <td className="mono" style={{ color: PALETTE[i % PALETTE.length] }}>{String(i + 1).padStart(2, "0")}</td>
                          <td>
                            <input className="field" value={p.name} onChange={(e) => setPart(i, { name: e.target.value })} />
                          </td>
                          <td>
                            <input className="field mono" type="number" min={1} max={source.pages} value={p.from} onChange={(e) => setPart(i, { from: Number(e.target.value) })} />
                          </td>
                          <td>
                            <input className="field mono" type="number" min={1} max={source.pages} value={p.to} onChange={(e) => setPart(i, { to: Number(e.target.value) })} />
                          </td>
                          <td className="mono text-center font-bold">{pages}</td>
                          <td className="mono text-center" style={{ color: "var(--primary)" }}>{computeSheets(pages, p.duplex)}</td>
                          <td>
                            <select className="field" value={p.binding} onChange={(e) => setPart(i, { binding: e.target.value })}>
                              {["small", "medium", "large"].map((k) => (
                                <option key={k} value={k}>{BINDING_LABELS[k]}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <select className="field" value={p.mode} onChange={(e) => setPart(i, { mode: e.target.value as any })}>
                              <option value="bw">أبيض وأسود</option>
                              <option value="color">ملوّن</option>
                            </select>
                          </td>
                          <td className="text-center">
                            <input type="checkbox" checked={p.duplex} onChange={(e) => setPart(i, { duplex: e.target.checked })} style={{ accentColor: "var(--primary)", width: 15, height: 15 }} />
                          </td>
                          <td>
                            <input className="field mono" type="number" min={0} placeholder="محسوب" value={p.price} onChange={(e) => setPart(i, { price: e.target.value })} />
                          </td>
                          <td>
                            <button className="btn btn-ghost btn-sm" onClick={() => setParts((x) => x.filter((_, k) => k !== i))} title="حذف الجزء">
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {parts.length ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {parts.map((p, i) => {
                    const price = p.price
                      ? Number(p.price)
                      : calcPrice({
                          pages: Math.max(0, p.to - p.from + 1),
                          mode: p.mode,
                          duplex: p.duplex,
                          bindingKey: p.binding,
                          config: data?.pricing as PricingConfig,
                        }).total;
                    return (
                      <div key={i} className="ticket p-2.5" style={{ paddingInlineStart: 12, minWidth: 190 }}>
                        <p className="text-[12.5px] font-bold truncate">{p.name}</p>
                        <p className="mono text-[16px] font-extrabold mt-0.5" style={{ color: "var(--accent)" }}>
                          {egp(price)} <span className="text-[10px]">ج.م</span>
                        </p>
                        <p className="stamp">
                          {computeSheets(Math.max(0, p.to - p.from + 1), p.duplex)} SHEETS · {MODE_LABELS[p.mode]} · {p.duplex ? "DUPLEX" : "SIMPLEX"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ─────────────────────────── viewer ─────────────────────────── */

function ViewerTab() {
  const { data, toast } = useApp();
  const [source, setSource] = useState<Source | null>(null);
  const [doc, setDoc] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [fit, setFit] = useState<"page" | "width">("page");
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const files = useMemo(() => (data?.books ?? []).filter((b: any) => b.filePath), [data]);

  const openBook = async (bookId: number) => {
    const book = (data?.books ?? []).find((b: any) => b.id === bookId);
    if (!book?.filePath) return toast("لا يوجد ملف لهذا الكتاب", "err");
    setBusy(true);
    try {
      const res = await fetch(`/api/file/${book.filePath}`);
      if (!res.ok) throw new Error("تعذّر قراءة الملف");
      const buf = await res.arrayBuffer();
      const d = await loadPdf(buf);
      setDoc(d);
      setSource({ name: book.fileName || book.title, buf, pages: d.numPages, bookId: book.id });
      setPage(1);
      toast(`فُتح ${book.title} — ${d.numPages} صفحة`, "ok");
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّر فتح الملف", "err");
    } finally {
      setBusy(false);
    }
  };

  const draw = useCallback(async () => {
    if (!doc || !canvasRef.current) return;
    try {
      let s = scale;
      if (fit === "width" || fit === "page") {
        const p = await doc.getPage(page);
        const vp = p.getViewport({ scale: 1 });
        const container = canvasRef.current.parentElement;
        const w = (container?.clientWidth ?? 700) - 8;
        const h = (container?.clientHeight ?? 700) - 8;
        s = fit === "width" ? w / vp.width : Math.min(w / vp.width, h / vp.height);
        s = Math.max(0.2, Math.min(s, 4));
      }
      await renderPage(doc, page, canvasRef.current, s);
    } catch (e) {
      console.error(e);
    }
  }, [doc, page, scale, fit]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!doc) return;
      const target = e.target as HTMLElement;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (e.key === "ArrowRight") setPage((p) => Math.max(1, p - 1));
      if (e.key === "ArrowLeft") setPage((p) => Math.min(doc.numPages, p + 1));
      if (e.key === "+" || e.key === "=") setScale((s) => Math.min(4, s + 0.2));
      if (e.key === "-") setScale((s) => Math.max(0.3, s - 0.2));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [doc]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[280px_1fr] gap-4">
      <section className="card overflow-hidden">
        <Band idx="A" title="اختر ملفاً" sub="OPEN PDF" />
        <div className="p-3 flex flex-col gap-2">
          {files.map((b: any) => (
            <button key={b.id} className="ticket p-2.5 text-start" onClick={() => openBook(b.id)}>
              <p className="text-[12.5px] font-bold truncate">{b.title}</p>
              <p className="stamp mt-0.5">{b.pageCount} PAGES · {b.fileName}</p>
            </button>
          ))}
          {!files.length ? <p className="text-[12.5px] p-3" style={{ color: "var(--muted)" }}>لا توجد ملفات مستوردة بعد.</p> : null}
        </div>
      </section>

      <section className="card overflow-hidden flex flex-col" style={{ minHeight: 560 }}>
        <Band idx="B" title={source?.name ?? "عارض الصفحات"} sub="PAGE VIEWER">
          <button className="btn btn-sm" onClick={() => setFit("page")}>ملاءمة الصفحة</button>
          <button className="btn btn-sm" onClick={() => setFit("width")}>ملاءمة العرض</button>
          <button className="btn btn-sm" onClick={() => setScale((s) => Math.max(0.3, s - 0.2))}>
            <ZoomOut size={13} />
          </button>
          <span className="mono text-[12px] px-2">{Math.round(scale * 100)}%</span>
          <button className="btn btn-sm" onClick={() => setScale((s) => Math.min(4, s + 0.2))}>
            <ZoomIn size={13} />
          </button>
          <button
            className="btn btn-sm"
            onClick={() => {
              const el = canvasRef.current?.parentElement;
              if (el?.requestFullscreen) el.requestFullscreen().catch(() => {});
            }}
          >
            <Maximize2 size={13} />
          </button>
        </Band>

        {!doc ? (
          <div className="p-4">
            <Empty title="لم يتم فتح ملف" hint="اختر كتاباً بملف PDF من القائمة — المسافة تفتح المعاينة من قائمة الكتب" />
          </div>
        ) : (
          <div className="flex-1 flex min-h-0">
            {/* thumbnails */}
            <div className="scroll w-[104px] shrink-0 p-2 flex flex-col gap-1.5" style={{ borderInlineEnd: "1px solid var(--line)", background: "var(--card-2)" }}>
              {Array.from({ length: Math.min(doc.numPages, 60) }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  onClick={() => setPage(n)}
                  className="mono text-[11px] py-1.5 rounded-[2px] transition-colors"
                  style={{
                    border: page === n ? "1px solid var(--accent)" : "1px solid var(--line)",
                    background: page === n ? "rgba(245,158,11,.15)" : "transparent",
                    color: page === n ? "var(--accent)" : "var(--muted)",
                  }}
                >
                  {n}
                </button>
              ))}
              {doc.numPages > 60 ? <p className="stamp text-center py-1">+{doc.numPages - 60}</p> : null}
            </div>

            {/* canvas */}
            <div className="flex-1 min-w-0 scroll p-2 flex flex-col items-center gap-2" style={{ background: "var(--card-2)" }}>
              <div className="w-full flex items-center justify-center" style={{ minHeight: 400 }}>
                <canvas ref={canvasRef} style={{ maxWidth: "100%", boxShadow: "0 10px 30px -18px rgba(0,0,0,.8)", background: "#fff" }} />
              </div>
              <div className="flex items-center gap-2 pb-2">
                <button className="btn btn-sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
                  <ChevronRight size={14} />
                </button>
                <input
                  className="field mono w-16 text-center"
                  value={page}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (v >= 1 && v <= doc.numPages) setPage(v);
                  }}
                />
                <span className="stamp">/ {doc.numPages}</span>
                <button className="btn btn-sm" onClick={() => setPage((p) => Math.min(doc.numPages, p + 1))} disabled={page >= doc.numPages}>
                  <ChevronLeft size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
        {busy ? <div className="p-2"><Spinner label="فتح الملف…" /></div> : null}
      </section>
    </div>
  );
}
