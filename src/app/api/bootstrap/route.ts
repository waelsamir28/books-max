import { bootstrap, ok, bad } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return ok(await bootstrap());
  } catch (e) {
    console.error(e);
    return bad("تعذّر تحميل بيانات النظام", 500);
  }
}
