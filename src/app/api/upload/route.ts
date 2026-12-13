import { savePdf, handleAction, ok, bad, num } from "@/lib/server";

export const dynamic = "force-dynamic";

/** Handles PDF import, split-file storage and cover thumbnail upload. */
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const kind = String(form.get("kind") ?? "pdf");

    if (kind === "thumbnail") {
      const bookId = num(form.get("bookId"));
      const data = String(form.get("data") ?? "");
      if (!bookId || !data) return bad("بيانات الصورة مفقودة");
      await handleAction("updateBook", { id: bookId, thumbnail: data });
      return ok({ ok: true });
    }

    const file = form.get("file");
    if (!(file instanceof File)) return bad("لم يتم إرفاق ملف");
    const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
    if (!isPdf) return bad("الملف ليس بصيغة PDF");

    const saved = await savePdf(file);
    const bookId = num(form.get("bookId"));

    if (kind === "import" && bookId) {
      await handleAction("updateBook", {
        id: bookId,
        filePath: saved.id,
        fileName: saved.originalName,
        fileSize: saved.size,
        pageCount: num(form.get("pageCount")) || undefined,
      });
      // version history is appended by direct insert below
      await appendVersion(bookId, saved);
      return ok({ ok: true, file: saved.id, size: saved.size, name: saved.originalName });
    }

    return ok({ ok: true, file: saved.id, size: saved.size, name: saved.originalName });
  } catch (e) {
    console.error(e);
    return bad(e instanceof Error ? e.message : "فشل رفع الملف", 500);
  }
}

async function appendVersion(bookId: number, saved: { id: string; size: number; originalName: string }) {
  const { db } = await import("@/db");
  const { pdfVersions } = await import("@/db/schema");
  const { eq } = await import("drizzle-orm");
  const prev = await db.select().from(pdfVersions).where(eq(pdfVersions.bookId, bookId));
  await db.insert(pdfVersions).values({
    bookId,
    version: prev.length + 1,
    fileName: saved.originalName,
    filePath: saved.id,
    fileSize: saved.size,
    note: prev.length ? "استبدال الملف — النسخة السابقة محفوظة" : "الاستيراد الأصلي",
  });
}
