import { handleAction, readBody, bad } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await readBody(req);
  if (!body.action) return bad("إجراء مفقود");
  try {
    return await handleAction(String(body.action), body);
  } catch (e) {
    console.error(e);
    return bad(e instanceof Error ? e.message : "حدث خطأ في الخادم", 500);
  }
}
