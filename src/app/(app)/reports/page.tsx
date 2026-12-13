"use client";

import { useMemo, useState } from "react";
import { Download, Printer, FileSpreadsheet } from "lucide-react";
import { useApp, egp, dateAr, num0 } from "@/lib/store";
import { Band, Badge, Spinner, Empty } from "@/components/ui";
import { PRINT_STATUS, ORDER_STATUS } from "@/lib/pricing";

type Range = "today" | "7d" | "month" | "all";

export default function ReportsPage() {
  const { data, loading } = useApp();
  const [range, setRange] = useState<Range>("month");

  const now = new Date();
  const from = useMemo(() => {
    const d = new Date(now);
    if (range === "today") d.setHours(0, 0, 0, 0);
    else if (range === "7d") d.setDate(d.getDate() - 7);
    else if (range === "month") d.setDate(1), d.setHours(0, 0, 0, 0);
    else d.setFullYear(2000);
    return d;
  }, [range]); // eslint-disable-line react-hooks/exhaustive-deps

  const orders: any[] = (data?.orders ?? []).filter((o: any) => new Date(o.createdAt) >= from && o.status !== "cancelled");
  const items: any[] = [];
  orders.forEach((o: any) => (o.items ?? []).forEach((i: any) => items.push({ ...i, order: o })));
  const revenue = orders.reduce((a: number, o: any) => a + Number(o.total), 0);
  const discount = orders.reduce((a: number, o: any) => a + Number(o.discountAmount), 0);
  const material = orders.reduce((a: number, o: any) => a + Number(o.materialCost), 0);
  const profit = orders.reduce((a: number, o: any) => a + Number(o.profit), 0);
  const margin = revenue ? (profit / revenue) * 100 : 0;

  const byDay = useMemo(() => {
    const map = new Map<string, number>();
    orders.forEach((o: any) => {
      const k = new Date(o.createdAt).toISOString().slice(0, 10);
      map.set(k, (map.get(k) ?? 0) + Number(o.total));
    });
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-14);
  }, [orders]);
  const maxDay = Math.max(1, ...byDay.map(([, v]) => v));

  const byTeacher = groupSum(items, (i) => i.teacher ?? "غير محدد", (i) => Number(i.lineTotal));
  const bySubject = groupSum(items, (i) => i.subject ?? "غير محدد", (i) => Number(i.lineTotal));
  const byBook = groupSum(items, (i) => i.label, (i) => Number(i.lineTotal));

  const ops = (data?.ops ?? []).filter((o: any) => new Date(o.createdAt) >= from);
  const materials = data?.materials ?? [];
  const valuation = materials.reduce((a: number, m: any) => a + Number(m.stock) * Number(m.unitCost), 0);
  const low = materials.filter((m: any) => Number(m.stock) <= Number(m.minStock));

  if (loading) return <Spinner label="جارٍ إعداد التقارير…" />;

  const exportCsv = () => {
    const rows = [["رقم الطلب", "التاريخ", "الطالب", "الحالة", "المجموع", "الخصم", "المواد", "الربح"]];
    orders.forEach((o: any) =>
      rows.push([
        o.orderNo,
        new Date(o.createdAt).toISOString().slice(0, 10),
        o.studentName ?? "",
        ORDER_STATUS.find((s) => s.key === o.status)?.label ?? o.status,
        String(o.total),
        String(o.discountAmount),
        String(o.materialCost),
        String(o.profit),
      ]),
    );
    const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ALG-BOOKS-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };

  return (
    <div className="pb-10">
      <section className="card overflow-hidden">
        <Band idx="٠٨" title="التقارير" sub={`REPORTS · ${orders.length} طلب في المدة المحددة`}>
          <div className="flex gap-1.5">
            {(
              [
                ["today", "اليوم"],
                ["7d", "7 أيام"],
                ["month", "الشهر"],
                ["all", "الكل"],
              ] as [Range, string][]
            ).map(([k, l]) => (
              <button key={k} className={`btn btn-sm ${range === k ? "btn-primary" : ""}`} onClick={() => setRange(k)}>
                {l}
              </button>
            ))}
          </div>
          <button className="btn btn-sm" onClick={exportCsv}>
            <FileSpreadsheet size={13} /> تصدير Excel/CSV
          </button>
          <button className="btn btn-sm" onClick={() => window.print()}>
            <Printer size={13} /> طباعة / PDF
          </button>
        </Band>

        <div className="flex flex-wrap" style={{ borderBottom: "1px solid var(--line)", background: "var(--card-2)" }}>
          {[
            ["المبيعات", egp(revenue), "ج.م", "var(--primary)"],
            ["عدد الطلبات", num0(orders.length), "طلب", "var(--primary)"],
            ["الخصومات", egp(discount), "ج.م", "var(--red)"],
            ["تكلفة المواد", egp(material), "ج.م", "var(--red)"],
            ["صافي الربح", egp(profit), "ج.م", "var(--green)"],
            ["هامش الربح", `${margin.toFixed(1)}%`, "", "var(--accent)"],
          ].map(([l, v, u, c]) => (
            <div key={l} className="px-5 py-3 flex-1 min-w-[150px]" style={{ borderInlineStart: "1px solid var(--line)" }}>
              <div className="stamp">{l}</div>
              <div className="mono text-[21px] font-extrabold mt-0.5" style={{ color: c }}>
                {v} {u ? <span className="text-[11px]" style={{ color: "var(--muted)" }}>{u}</span> : null}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        {/* daily chart */}
        <section className="card overflow-hidden">
          <Band idx="A" title="المبيعات اليومية" sub="DAILY SALES · آخر 14 يوماً" />
          <div className="p-4">
            {byDay.length ? (
              <div className="flex items-end gap-1.5" style={{ height: 190 }}>
                {byDay.map(([day, v], i) => (
                  <div key={day} className="flex-1 flex flex-col items-center gap-1 min-w-0" title={`${day} — ${egp(v)} ج.م`}>
                    <span className="mono text-[9.5px]" style={{ color: "var(--muted)" }}>{Math.round(v)}</span>
                    <div
                      className="w-full rounded-t-[2px]"
                      style={{
                        height: `${(v / maxDay) * 130}px`,
                        background: i === byDay.length - 1 ? "var(--accent)" : "var(--primary)",
                        transition: "height .5s cubic-bezier(.2,.8,.2,1)",
                      }}
                    />
                    <span className="mono text-[9px]" style={{ color: "var(--muted)" }}>{day.slice(5)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title="لا توجد مبيعات في هذه المدة" />
            )}
          </div>
        </section>

        {/* most requested */}
        <section className="card overflow-hidden">
          <Band idx="B" title="الكتب الأكثر طلباً" sub="MOST REQUESTED BOOKS" />
          <div className="p-3 scroll" style={{ maxHeight: 260 }}>
            {byBook.length ? (
              <table className="ledger">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>الكتاب / البند</th>
                    <th>مرات</th>
                    <th>القيمة</th>
                  </tr>
                </thead>
                <tbody>
                  {byBook.slice(0, 12).map(([k, v, c], i) => (
                    <tr key={k}>
                      <td className="mono">{String(i + 1).padStart(2, "0")}</td>
                      <td className="font-semibold max-w-[260px] truncate">{k}</td>
                      <td className="mono">{c}</td>
                      <td className="mono font-bold">{egp(v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-[12.5px] text-center py-6" style={{ color: "var(--muted)" }}>لا بيانات.</p>
            )}
          </div>
        </section>

        {/* teacher */}
        <section className="card overflow-hidden">
          <Band idx="C" title="المبيعات حسب المعلم" sub="BY TEACHER" />
          <div className="p-3 scroll" style={{ maxHeight: 260 }}>
            {byTeacher.length ? (
              <table className="ledger">
                <thead>
                  <tr>
                    <th>المعلّم</th>
                    <th>بنود</th>
                    <th>القيمة</th>
                  </tr>
                </thead>
                <tbody>
                  {byTeacher.map(([k, v, c]) => (
                    <tr key={k}>
                      <td className="font-semibold">{k}</td>
                      <td className="mono">{c}</td>
                      <td className="mono font-bold">{egp(v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-[12.5px] text-center py-6" style={{ color: "var(--muted)" }}>لا بيانات.</p>
            )}
          </div>
        </section>

        {/* subject */}
        <section className="card overflow-hidden">
          <Band idx="D" title="المبيعات حسب المادة" sub="BY SUBJECT" />
          <div className="p-3 scroll" style={{ maxHeight: 260 }}>
            {bySubject.length ? (
              <table className="ledger">
                <thead>
                  <tr>
                    <th>المادة</th>
                    <th>بنود</th>
                    <th>القيمة</th>
                  </tr>
                </thead>
                <tbody>
                  {bySubject.map(([k, v, c]) => (
                    <tr key={k}>
                      <td className="font-semibold">{k}</td>
                      <td className="mono">{c}</td>
                      <td className="mono font-bold">{egp(v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-[12.5px] text-center py-6" style={{ color: "var(--muted)" }}>لا بيانات.</p>
            )}
          </div>
        </section>

        {/* printing ops */}
        <section className="card overflow-hidden">
          <Band idx="E" title="تقرير عمليات الطباعة" sub="PRINTING OPERATIONS" />
          <div className="p-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PRINT_STATUS.map((s) => {
                const c = ops.filter((o: any) => o.status === s.key).length;
                return (
                  <div key={s.key} className="p-2.5" style={{ border: "1px solid var(--line)", borderRadius: 3 }}>
                    <div className="mono text-[19px] font-extrabold">{c}</div>
                    <div className="stamp">{s.label}</div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-3 flex-wrap">
              <Badge tone="blue">{ops.length} عملية</Badge>
              <Badge tone="amber">{egp(ops.reduce((a: number, o: any) => a + Number(o.cost), 0))} ج.م تكلفة</Badge>
              <Badge tone="green">{num0(ops.reduce((a: number, o: any) => a + (o.sheets ?? 0), 0))} ورقة</Badge>
            </div>
          </div>
        </section>

        {/* inventory + profit */}
        <section className="card overflow-hidden">
          <Band idx="F" title="المخزون والأرباح" sub="INVENTORY & PROFIT" />
          <div className="p-3">
            <table className="ledger">
              <thead>
                <tr>
                  <th>المادة</th>
                  <th>رصيد</th>
                  <th>قيمة</th>
                </tr>
              </thead>
              <tbody>
                {materials.map((m: any) => (
                  <tr key={m.id}>
                    <td className="font-semibold">
                      {m.name}
                      {Number(m.stock) <= Number(m.minStock) ? <span className="badge badge-red ms-2">منخفض</span> : null}
                    </td>
                    <td className="mono">{m.stock} {m.unit}</td>
                    <td className="mono font-bold">{egp(Number(m.stock) * Number(m.unitCost))}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="font-extrabold" colSpan={2}>إجمالي قيمة المخزون</td>
                  <td className="mono font-extrabold" style={{ color: "var(--accent)" }}>{egp(valuation)}</td>
                </tr>
              </tfoot>
            </table>
            <div className="mt-3 p-2.5 rounded-[3px]" style={{ background: "var(--card-2)", border: "1px solid var(--line)" }}>
              <p className="text-[12.5px]">
                مواد منخفضة: <strong style={{ color: low.length ? "var(--red)" : "var(--green)" }}>{low.length}</strong> ·
                <span className="mx-2">إجمالي الربح المسجّل: <strong style={{ color: "var(--green)" }}>{egp((data?.stats?.netProfit ?? 0))} ج.م</strong></span>
              </p>
              <p className="stamp mt-1">REPORT RANGE: {dateAr(from)} → {dateAr(new Date())}</p>
            </div>
          </div>
        </section>
      </div>

      <div className="mt-4 flex items-center gap-2 flex-wrap">
        <Badge tone="blue">تُحفظ أسعار الطلب التاريخية ولا تتأثر بتغيير إعدادات التسعير</Badge>
        <Badge>التصدير CSV بترميز UTF-8 يدعم Excel العربي</Badge>
        <span className="stamp ms-auto flex items-center gap-1"><Download size={11} /> ALG-BOOKS REPORTS</span>
      </div>
    </div>
  );
}

function groupSum<T>(list: T[], key: (t: T) => string, val: (t: T) => number): [string, number, number][] {
  const map = new Map<string, [number, number]>();
  list.forEach((t) => {
    const k = key(t);
    const cur = map.get(k) ?? [0, 0];
    cur[0] += val(t);
    cur[1] += 1;
    map.set(k, cur);
  });
  return [...map.entries()]
    .map(([k, [v, c]]) => [k, v, c] as [string, number, number])
    .sort((a, b) => b[1] - a[1]);
}
