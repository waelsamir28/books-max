"use client";

import * as pdfjs from "pdfjs-dist";
import { PDFDocument } from "pdf-lib";

let configured = false;
function ensureWorker() {
  if (configured) return;
  try {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
  } catch {
    /* falls back to main-thread worker */
  }
  configured = true;
}

export type LoadedPdf = Awaited<ReturnType<typeof pdfjs.getDocument>["promise"]>;

export async function loadPdf(data: ArrayBuffer): Promise<LoadedPdf> {
  ensureWorker();
  const task = pdfjs.getDocument({ data });
  return task.promise;
}

export async function pageCountOf(data: ArrayBuffer): Promise<number> {
  try {
    const doc = await loadPdf(data.slice(0));
    return doc.numPages;
  } catch {
    return 0;
  }
}

/** Renders one page into a canvas. Returns a JPEG data URL (used as cached thumbnail). */
export async function renderPage(
  doc: LoadedPdf,
  pageNum: number,
  canvas: HTMLCanvasElement,
  scale: number,
): Promise<void> {
  const page = await doc.getPage(pageNum);
  const viewport = page.getViewport({ scale });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(viewport.width * dpr);
  canvas.height = Math.floor(viewport.height * dpr);
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("تعذّر تجهيز سطح الرسم");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, viewport.width, viewport.height);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (page as any).render({ canvas, canvasContext: ctx, viewport }).promise;
}

export async function firstPageThumb(data: ArrayBuffer, maxW = 460): Promise<string | null> {
  try {
    const doc = await loadPdf(data.slice(0));
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const scale = maxW / base.width;
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (page as any).render({ canvas, canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL("image/jpeg", 0.72);
  } catch {
    return null;
  }
}

export type PartSpec = { name: string; from: number; to: number };

export type PlanIssue = { index: number; message: string };

/** Validates the splitting plan: ranges, overlaps, missing/invalid pages. */
export function validatePlan(parts: PartSpec[], totalPages: number): PlanIssue[] {
  const issues: PlanIssue[] = [];
  if (!parts.length) issues.push({ index: -1, message: "أضف جزءاً واحداً على الأقل" });
  const covered = new Array<boolean>(Math.max(totalPages, 0) + 1).fill(false);
  parts.forEach((p, i) => {
    if (!p.name.trim()) issues.push({ index: i, message: `الجزء ${i + 1}: الاسم مطلوب` });
    if (p.from < 1) issues.push({ index: i, message: `الجزء ${i + 1}: رقم البداية يجب أن يكون 1 أو أكبر` });
    if (p.to > totalPages) issues.push({ index: i, message: `الجزء ${i + 1}: نهاية ${p.to} تتجاوز عدد الصفحات (${totalPages})` });
    if (p.to < p.from) issues.push({ index: i, message: `الجزء ${i + 1}: النهاية قبل البداية` });
    if (p.from > p.to) return;
    for (let pnum = p.from; pnum <= Math.min(p.to, totalPages); pnum++) {
      if (covered[pnum]) issues.push({ index: i, message: `الجزء ${i + 1}: تداخل عند الصفحة ${pnum}` });
      covered[pnum] = true;
    }
  });
  const missing: number[] = [];
  for (let i = 1; i <= totalPages; i++) if (!covered[i]) missing.push(i);
  if (missing.length && totalPages > 0) {
    issues.push({
      index: -1,
      message: `صفحات غير موزّعة: ${summarize(missing)}`,
    });
  }
  return issues;
}

function summarize(list: number[]): string {
  const ranges: string[] = [];
  let start = list[0];
  let prev = list[0];
  for (let i = 1; i <= list.length; i++) {
    const cur = list[i];
    if (cur === prev + 1) {
      prev = cur;
      continue;
    }
    ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
    start = cur;
    prev = cur;
  }
  return ranges.slice(0, 6).join("، ") + (ranges.length > 6 ? "…" : "");
}

/** Generates one independent PDF per part (optionally with a custom cover page). */
export async function buildParts(
  original: ArrayBuffer,
  parts: (PartSpec & { cover?: string | null })[],
): Promise<{ name: string; blob: Blob; pages: number }[]> {
  const source = await PDFDocument.load(original, { ignoreEncryption: true });
  const out: { name: string; blob: Blob; pages: number }[] = [];

  for (const p of parts) {
    const doc = await PDFDocument.create();
    doc.setTitle(p.name);
    doc.setProducer("ALG-BOOKS");
    const indices: number[] = [];
    for (let n = p.from; n <= p.to; n++) if (n >= 1 && n <= source.getPageCount()) indices.push(n - 1);
    if (!indices.length) throw new Error(`لا توجد صفحات صالحة في ${p.name}`);
    const copied = await doc.copyPages(source, indices);
    copied.forEach((pg) => doc.addPage(pg));

    if (p.cover) {
      const png = await doc.embedPng(p.cover);
      const coverPage = doc.insertPage(0, [595.28, 841.89]);
      coverPage.drawImage(png, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }

    const bytes = await doc.save({ useObjectStreams: false });
    out.push({
      name: `${sanitize(p.name)}.pdf`,
      blob: new Blob([bytes as unknown as BlobPart], { type: "application/pdf" }),
      pages: copied.length + (p.cover ? 1 : 0),
    });
  }
  return out;
}

function sanitize(s: string) {
  return s.replace(/[\\/:*?"<>|]/g, "-").trim() || "part";
}

export type CoverInput = {
  library: string;
  phone: string;
  student?: string;
  teacher: string;
  subject: string;
  part: string;
  year: string;
  mono?: boolean;
  pages?: number;
  mode?: string;
};

/** Draws a library cover on a canvas (Arabic renders natively) → PNG data URL. */
export async function makeCover(input: CoverInput): Promise<string> {
  const W = 1240;
  const H = 1754;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("تعذّر إنشاء الغلاف");

  const mono = !!input.mono;
  const paper = mono ? "#ffffff" : "#f5efe3";
  const ink = mono ? "#111827" : "#172554";
  const accent = mono ? "#111827" : "#2563eb";
  const flag = mono ? "#111827" : "#f59e0b";

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);

  // border frame
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.strokeRect(60, 60, W - 120, H - 120);
  ctx.lineWidth = 2;
  ctx.strokeRect(76, 76, W - 152, H - 152);

  // top color band
  ctx.fillStyle = accent;
  ctx.fillRect(76, 76, W - 152, 210);
  ctx.fillStyle = flag;
  ctx.fillRect(76, 286, W - 152, 14);

  ctx.direction = "rtl";
  ctx.textAlign = "right";

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 74px Cairo, sans-serif";
  ctx.fillText(input.library, W - 130, 195);

  ctx.font = "600 34px Cairo, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.fillText("غلاف مكتبي — مطبعة ALG-BOOKS", W - 130, 250);

  let y = 470;
  const line = (label: string, value: string, big = false) => {
    ctx.fillStyle = ink;
    ctx.font = "700 34px Cairo, sans-serif";
    ctx.fillText(label, W - 130, y);
    ctx.font = `${big ? 800 : 600} ${big ? 62 : 44}px Cairo, sans-serif`;
    ctx.fillStyle = big ? accent : ink;
    ctx.fillText(value || "—", W - 130, y + (big ? 78 : 60));
    y += big ? 150 : 120;
    ctx.strokeStyle = "rgba(23,37,84,.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(130, y - 46);
    ctx.lineTo(W - 130, y - 46);
    ctx.stroke();
  };

  line("المادة / الجزء", input.part, true);
  line("المعلّم", input.teacher);
  line("المادة الدراسية", input.subject);
  if (input.student) line("اسم الطالب", input.student);
  line("العام الدراسي", input.year);
  line("التليفون", input.phone);

  ctx.direction = "ltr";
  ctx.textAlign = "left";
  ctx.fillStyle = ink;
  ctx.font = "600 30px 'IBM Plex Mono', monospace";
  ctx.fillText(
    `${input.pages ?? ""} ${input.mode ?? ""}`.trim() || "ALG-BOOKS",
    130,
    H - 140,
  );
  ctx.textAlign = "right";
  ctx.direction = "rtl";
  ctx.font = "700 30px Cairo, sans-serif";
  ctx.fillText("م/ وائل الجمال", W - 130, H - 140);

  return canvas.toDataURL("image/png");
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
