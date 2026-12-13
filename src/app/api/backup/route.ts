import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { listBackups, ok, bad, BACKUP_DIR } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const name = url.searchParams.get("name");
    if (name) {
      const safe = path.basename(name);
      const full = path.join(BACKUP_DIR, safe);
      if (!full.startsWith(BACKUP_DIR)) return bad("مسار غير صحيح", 400);
      const buf = await fs.readFile(full).catch(() => null);
      if (!buf) return bad("النسخة غير موجودة", 404);
      return new NextResponse(buf, {
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="${safe}"`,
        },
      });
    }
    return ok({ backups: await listBackups() });
  } catch (e) {
    console.error(e);
    return bad("تعذّر قراءة النسخ الاحتياطية", 500);
  }
}
