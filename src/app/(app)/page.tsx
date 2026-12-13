"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  BookPlus,
  FileUp,
  Scissors,
  UserPlus,
  Printer,
  FileBarChart,
  ArrowLeft,
  AlertTriangle,
  Clock,
} from "lucide-react";
import { useApp, egp, dateAr, relTime, num0 } from "@/lib/store";
import { Band, StatTile, Badge, Spinner, Empty, StatusPill, Money } from "@/components/ui";

const AR_IDX = ["٠١", "٠٢", "٠٣", "٠٤", "٠٥", "٠٦"];

export default function DashboardPage() {
  const { data, loading, error, refresh } = useApp();
  const router = useRouter();

  const s = data?.stats ?? {};
  const mostRequested = useMemo(
    () => [...(data?.books ?? [])].sort((a: any, b: any) => b.requestCount - a.requestCount).slice(0, 6),
    [data],
  );
  const recentAdded = useMemo(() => [...(data?.books ?? [])].slice(0, 5), [data]);
  const recentUpdated = useMemo(
    () => [...(data?.books ?? [])].sort((a: any, b: any) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 5),
    [data],
  );
  const pending = useMemo(
    () => (data?.orders ?? []).filter((o: any) => !["completed", "delivered", "cancelled"].includes(o.status)).slice(0, 6),
    [data],
  );
  const recentOps = useMemo(() => (data?.ops ?? []).slice(0, 6), [data]);
  const lowStock = data?.lowStock ?? [];
  const favorites = useMemo(() => (data?.books ?? []).filter((b: any) => b.favorite).slice(0, 4), [data]);

  if (loading) return <Spinner label="جارٍ تحميل لوحة التحكم…" />;
  if (error)
    return (
      <div className="p-8 text-center">
        <p className="font-extrabold">{error}</p>
        <button className="btn btn-primary mt-3" onClick={() => refresh()}>
          إعادة المحاولة
        </button>
      </div>
    );

  const quick = [
    { label: "كتاب جديد", latin: "NEW BOOK", icon: BookPlus, to: "/books?new=1" },
    { label: "استيراد PDF", latin: "IMPORT", icon: FileUp, to: "/pdf?import=1" },
    { label: "تقطيع PDF", latin: "SPLIT", icon: Scissors, to: "/pdf?split=1" },
    { label: "طلب طالب", latin: "ORDER", icon: UserPlus, to: "/orders?new=1" },
    { label: "سلة الطباعة", latin: "PRINT", icon: Printer, to: "/printing" },
    { label: "تقرير اليوم", latin: "REPORT", icon: FileBarChart, to: "/reports" },
  ];

  const maxReq = Math.max(1, ...mostRequested.map((b: any) => b.requestCount));

  return (
    <div className="pb-10">
      {/* ── hero band ─────────────────────────────────────── */}
      <section className="relative overflow-hidden grain" style={{ height: 232 }}>
        <img
          src="/images/press-hero.jpg"
          alt="مطبعة offset"
          className="absolute inset-0 w-full h-full object-cover"
          style={{ objectPosition: "50% 50%", transform: "scaleX(-1)" }}
        />
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(to left, rgba(17,24,39,.97) 0%, rgba(17,24,39,.88) 42%, rgba(17,24,39,.42) 100%)" }}
        />
        <div className="relative h-full flex flex-col justify-center px-7 max-w-[1500px]">
          <div className="flex items-center gap-3">
            <span className="idx mono text-[12px] px-2 py-0.5 rounded-[3px]" style={{ color: "var(--accent)", border: "1px solid rgba(245,158,11,.55)" }}>
              {AR_IDX[0]}
            </span>
            <span className="stamp" style={{ color: "#93c5fd" }}>DASHBOARD · لوحة التحكم</span>
            <span className="stamp hidden sm:inline" style={{ color: "rgba(203,213,225,.7)" }}>
              {dateAr(new Date())}
            </span>
          </div>
          <h1 className="mt-2 text-white font-extrabold leading-[1.15]" style={{ fontSize: "clamp(26px,3.4vw,42px)" }}>
            {data?.library?.name}
          </h1>
          <p className="mt-1.5 text-[13.5px] max-w-xl" style={{ color: "#cbd5e1" }}>
            إدارة الكتب والأجزاء · تقطيع PDF · تسعير الطباعة · طلبات الطلاب · المخزون والتقارير
          </p>

          <div className="flex flex-wrap gap-x-8 gap-y-2 mt-4">
            {[
              { l: "مبيعات اليوم", v: egp(s.todaySales ?? 0), u: "ج.م" },
              { l: "طلبات اليوم", v: num0(s.todayOrders ?? 0), u: "طلب" },
              { l: "إيراد الشهر", v: egp(s.monthRevenue ?? 0), u: "ج.م" },
              { l: "صافي الربح", v: egp(s.netProfit ?? 0), u: "ج.م" },
            ].map((x) => (
              <div key={x.l}>
                <div className="mono text-[19px] font-extrabold" style={{ color: "var(--accent)" }}>
                  {x.v}
                  <span className="text-[10px] ms-1" style={{ color: "#cbd5e1" }}>{x.u}</span>
                </div>
                <div className="stamp" style={{ color: "rgba(148,163,184,.95)" }}>{x.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── stat strip ────────────────────────────────────── */}
      <section className="scroll-x" style={{ borderBottom: "1px solid var(--line)", background: "var(--card)" }}>
        <div className="flex min-w-[900px]">
          <StatTile latin="TOTAL BOOKS" label="إجمالي الكتب" value={s.totalBooks ?? 0} />
          <StatTile latin="BOOK PARTS" label="أجزاء الكتب" value={s.totalParts ?? 0} tone="amber" />
          <StatTile latin="TODAY SALES" label="مبيعات اليوم" value={s.todaySales ?? 0} prefix="" suffix="" tone="green" hint="جنيه مصري" />
          <StatTile latin="TODAY ORDERS" label="طلبات اليوم" value={s.todayOrders ?? 0} />
          <StatTile latin="PRINT OPS" label="عمليات الطباعة" value={s.totalOps ?? 0} tone="amber" />
          <StatTile latin="MONTH REVENUE" label="إيراد الشهر" value={s.monthRevenue ?? 0} tone="green" hint="جنيه مصري" />
          <StatTile latin="MATERIAL COST" label="تكلفة المواد" value={s.materialCost ?? 0} tone="red" hint="جنيه مصري" />
          <StatTile latin="NET PROFIT" label="صافي الربح" value={s.netProfit ?? 0} tone="green" hint="بعد خصم المواد" />
        </div>
      </section>

      {/* ── quick actions ─────────────────────────────────── */}
      <div className="px-6 pt-6">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {quick.map((q, i) => {
            const Icon = q.icon;
            return (
              <motion.button
                key={q.label}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04, duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
                className="ticket text-start p-3 group"
                onClick={() => router.push(q.to)}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-8 w-8 grid place-items-center rounded-[3px]"
                    style={{ background: "color-mix(in srgb, var(--primary) 18%, transparent)", color: "var(--primary)" }}
                  >
                    <Icon size={16} />
                  </span>
                  <span className="text-[13px] font-extrabold">{q.label}</span>
                  <ArrowLeft size={14} className="ms-auto opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--accent)" }} />
                </div>
                <div className="stamp mt-1.5">{q.latin}</div>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* ── main grid ─────────────────────────────────────── */}
      <div className="px-6 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* most requested */}
        <section className="lg:col-span-5 card overflow-hidden">
          <Band idx={AR_IDX[1]} title="الكتب الأكثر طلباً" sub="MOST REQUESTED · حسب عدد البنود المباعة">
            <Link href="/reports" className="btn btn-ghost btn-sm">التقرير الكامل</Link>
          </Band>
          <div className="p-4 flex flex-col gap-3">
            {mostRequested.map((b: any, i: number) => (
              <div key={b.id} className="flex items-center gap-3">
                <span className="mono text-[11px] w-5" style={{ color: "var(--muted)" }}>{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <p className="text-[13px] font-bold truncate">{b.title}</p>
                    <span className="mono text-[11.5px] ms-auto shrink-0" style={{ color: "var(--accent)" }}>
                      {b.requestCount}
                    </span>
                  </div>
                  <div className="h-[5px] mt-1.5 rounded-[2px] overflow-hidden" style={{ background: "var(--card-2)" }}>
                    <motion.div
                      className="h-full"
                      style={{ background: i === 0 ? "var(--accent)" : "var(--primary)" }}
                      initial={{ width: 0 }}
                      animate={{ width: `${(b.requestCount / maxReq) * 100}%` }}
                      transition={{ duration: 0.6, delay: 0.05 * i, ease: [0.2, 0.8, 0.2, 1] }}
                    />
                  </div>
                  <p className="text-[11px] mt-1 truncate" style={{ color: "var(--muted)" }}>
                    {b.subjectName} · {b.teacherName}
                  </p>
                </div>
              </div>
            ))}
            {!mostRequested.length ? <Empty title="لا توجد بيانات مبيعات بعد" /> : null}
          </div>
        </section>

        {/* pending orders */}
        <section className="lg:col-span-4 card overflow-hidden">
          <Band idx={AR_IDX[2]} title="طلبات معلّقة" sub="PENDING ORDERS">
            <Link href="/orders" className="btn btn-ghost btn-sm">كل الطلبات</Link>
          </Band>
          <div className="p-3 flex flex-col gap-2">
            {pending.length ? (
              pending.map((o: any) => (
                <div key={o.id} className="ticket p-2.5" style={{ paddingInlineStart: 12 }}>
                  <div className="flex items-center gap-2">
                    <span className="mono text-[12px] font-bold">{o.orderNo}</span>
                    <span className="ms-auto">
                      <StatusPill tone={toneOf(o.status)}>{statusLabel(o.status)}</StatusPill>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[12.5px] truncate">{o.studentName ?? "بدون اسم"}</span>
                    <span className="mono text-[12.5px] font-bold ms-auto" style={{ color: "var(--accent)" }}>
                      {egp(Number(o.total))} ج.م
                    </span>
                  </div>
                  <div className="stamp mt-1">{relTime(o.createdAt)} · {o.items?.length ?? 0} بنود</div>
                </div>
              ))
            ) : (
              <Empty title="لا توجد طلبات معلّقة" hint="كل الطلبات مكتملة أو مسلّمة" />
            )}
          </div>
        </section>

        {/* low stock */}
        <section className="lg:col-span-3 card overflow-hidden">
          <Band idx={AR_IDX[3]} title="مخزون منخفض" sub="LOW STOCK ALERTS">
            <span className="badge badge-red">{lowStock.length}</span>
          </Band>
          <div className="p-3 flex flex-col gap-2">
            {lowStock.length ? (
              lowStock.map((m: any) => (
                <div key={m.id} className="flex items-center gap-2.5 p-2" style={{ border: "1px solid rgba(239,68,68,.35)", borderRadius: 3, background: "rgba(239,68,68,.08)" }}>
                  <AlertTriangle size={15} style={{ color: "var(--red)" }} />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold truncate">{m.name}</p>
                    <p className="mono text-[11px]" style={{ color: "var(--muted)" }}>
                      {m.stock} / {m.minStock} {m.unit}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-[12.5px] py-6 text-center" style={{ color: "var(--muted)" }}>
                كل المواد فوق الحد الأدنى.
              </p>
            )}
            <Link href="/inventory" className="btn btn-sm mt-1">إدارة المخزون</Link>
          </div>
        </section>

        {/* recent printing */}
        <section className="lg:col-span-5 card overflow-hidden">
          <Band idx={AR_IDX[4]} title="آخر نشاط طباعة" sub="RECENT PRINTING ACTIVITY">
            <Link href="/printing" className="btn btn-ghost btn-sm">مركز الطباعة</Link>
          </Band>
          <div className="scroll" style={{ maxHeight: 300 }}>
            <table className="ledger">
              <thead>
                <tr>
                  <th>العملية</th>
                  <th>أوراق</th>
                  <th>التكلفة</th>
                  <th>الحالة</th>
                  <th>الوقت</th>
                </tr>
              </thead>
              <tbody>
                {recentOps.map((o: any) => (
                  <tr key={o.id}>
                    <td className="font-semibold max-w-[240px] truncate">{o.label}</td>
                    <td className="mono">{o.sheets}</td>
                    <td className="mono">{egp(Number(o.cost))}</td>
                    <td>
                      <StatusPill tone={printTone(o.status)}>{printLabel(o.status)}</StatusPill>
                    </td>
                    <td className="stamp">{relTime(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!recentOps.length ? <div className="p-4"><Empty title="لا توجد عمليات طباعة" /></div> : null}
          </div>
        </section>

        {/* recently added / updated */}
        <section className="lg:col-span-4 card overflow-hidden">
          <Band idx={AR_IDX[5]} title="أُضيف حديثاً وحُدّث" sub="RECENTLY ADDED & UPDATED">
            <Link href="/books" className="btn btn-ghost btn-sm">المكتبة</Link>
          </Band>
          <div className="p-3 grid grid-cols-2 gap-2">
            <div>
              <div className="stamp mb-1.5">RECENTLY ADDED</div>
              {recentAdded.map((b: any) => (
                <Link key={b.id} href="/books" className="block py-1.5 text-[12px] font-semibold truncate hover:underline" style={{ borderBottom: "1px solid var(--line)" }}>
                  {b.title}
                </Link>
              ))}
            </div>
            <div>
              <div className="stamp mb-1.5">LAST UPDATED</div>
              {recentUpdated.map((b: any) => (
                <Link key={b.id} href="/books" className="block py-1.5 text-[12px] font-semibold truncate hover:underline" style={{ borderBottom: "1px solid var(--line)" }}>
                  {b.title}
                  <span className="block stamp">{relTime(b.updatedAt)}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* favorites + activity */}
        <section className="lg:col-span-3 card overflow-hidden">
          <Band idx="★" title="الكتب المفضلة" sub="FAVORITES" />
          <div className="p-3 flex flex-col gap-2">
            {favorites.length ? (
              favorites.map((b: any) => (
                <div key={b.id} className="flex items-center gap-2">
                  <img src={b.cover ?? "/images/cover-a.jpg"} alt="" className="h-9 w-7 object-cover rounded-[2px]" />
                  <div className="min-w-0">
                    <p className="text-[12px] font-bold truncate">{b.title}</p>
                    <p className="stamp">{b.teacherName}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-[12.5px] py-4 text-center" style={{ color: "var(--muted)" }}>لا كتب مفضلة بعد.</p>
            )}
            <div className="mt-2 pt-2" style={{ borderTop: "1px solid var(--line)" }}>
              <div className="stamp mb-1.5 flex items-center gap-1"><Clock size={11} /> ACTIVITY LOG</div>
              {(data?.logs ?? []).slice(0, 5).map((l: any) => (
                <p key={l.id} className="text-[11.5px] py-1" style={{ color: "var(--muted)", borderBottom: "1px solid var(--line)" }}>
                  <span className="mono" style={{ color: "var(--primary)" }}>{l.action}</span> · {l.detail}
                </p>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="px-6 mt-6 flex items-center gap-3 flex-wrap">
        <Badge tone="blue">SQLite/PostgreSQL · معاملات مضمّنة</Badge>
        <Badge>الأسعار محفوظة مع كل طلب</Badge>
        <Badge tone="amber">الفتح في Foxit لا يسجل الطباعة تلقائياً</Badge>
        <span className="stamp ms-auto">ALG-BOOKS · {data?.library?.developer} · {data?.library?.phone}</span>
      </div>
    </div>
  );
}

function statusLabel(s: string) {
  return (
    { new: "جديد", preparing: "قيد التجهيز", ready: "جاهز للطباعة", printing: "قيد الطباعة", completed: "مكتمل", delivered: "تم التسليم", cancelled: "ملغي" } as Record<string, string>
  )[s] ?? s;
}
function toneOf(s: string) {
  return (
    { new: "slate", preparing: "blue", ready: "amber", printing: "amber", completed: "green", delivered: "green", cancelled: "red" } as Record<string, string>
  )[s] ?? "slate";
}
function printLabel(s: string) {
  return ({ prepared: "محضّر", opened: "فُتح في Foxit", confirmed: "مؤكَّد", completed: "مكتمل", cancelled: "ملغي" } as Record<string, string>)[s] ?? s;
}
function printTone(s: string) {
  return ({ prepared: "slate", opened: "blue", confirmed: "amber", completed: "green", cancelled: "red" } as Record<string, string>)[s] ?? "slate";
}
