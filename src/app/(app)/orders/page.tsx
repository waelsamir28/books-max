"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Eye, Trash2, CheckCircle2, Printer, ShoppingCart, Filter } from "lucide-react";
import { useApp, egp, dateAr, timeAr, relTime } from "@/lib/store";
import { Band, Badge, Modal, Spinner, Empty, StatusPill, Field } from "@/components/ui";
import { ORDER_STATUS } from "@/lib/pricing";

const statusLabel = (s: string) => ORDER_STATUS.find((x) => x.key === s)?.label ?? s;
const statusTone = (s: string) => ORDER_STATUS.find((x) => x.key === s)?.tone ?? "slate";

export default function OrdersPage() {
  return (
    <Suspense fallback={<Spinner label="جارٍ تحميل الطلبات…" />}>
      <OrdersInner />
    </Suspense>
  );
}

function OrdersInner() {
  const { data, loading, action, refresh, toast, setBasketOpen } = useApp();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [detail, setDetail] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (params.get("new") === "1") setBasketOpen(true);
  }, [params, setBasketOpen]);

  const orders = useMemo(() => {
    const list = data?.orders ?? [];
    return list.filter((o: any) => {
      if (status && o.status !== status) return false;
      if (q.trim()) {
        const hay = `${o.orderNo} ${o.studentName ?? ""}`.toLowerCase();
        if (!hay.includes(q.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [data, status, q]);

  const todaySales = data?.stats?.todaySales ?? 0;
  const monthRevenue = data?.stats?.monthRevenue ?? 0;
  const pending = data?.stats?.pendingOrders ?? 0;
  const avg = orders.length ? orders.reduce((a: number, o: any) => a + Number(o.total), 0) / orders.length : 0;

  const setStatusFor = async (o: any, next: string) => {
    setBusy(true);
    try {
      await action({ action: "updateOrder", id: o.id, status: next });
      await refresh();
      toast(`${o.orderNo} → ${statusLabel(next)}`, "ok");
      setDetail((d: any) => (d && d.id === o.id ? { ...d, status: next } : d));
    } catch (e) {
      toast(e instanceof Error ? e.message : "فشل التحديث", "err");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Spinner label="جارٍ تحميل الطلبات…" />;

  return (
    <div className="pb-10">
      <section className="card overflow-hidden">
        <Band idx="٠٤" title="الطلبات والمبيعات" sub={`ORDERS · ${orders.length} طلب`}>
          <button className="btn btn-primary btn-sm" onClick={() => setBasketOpen(true)}>
            <ShoppingCart size={14} /> فتح الكتيّب
          </button>
        </Band>

        <div className="flex flex-wrap" style={{ borderBottom: "1px solid var(--line)", background: "var(--card-2)" }}>
          {[
            ["مبيعات اليوم", egp(todaySales), "ج.م", "green"],
            ["إيراد الشهر", egp(monthRevenue), "ج.م", "blue"],
            ["طلبات معلّقة", String(pending), "طلب", "amber"],
            ["متوسط الطلب", egp(avg), "ج.م", "blue"],
          ].map(([l, v, u, tone]) => (
            <div key={l} className="px-5 py-3 flex-1 min-w-[170px]" style={{ borderInlineStart: "1px solid var(--line)" }}>
              <div className="stamp">{l}</div>
              <div className="mono text-[22px] font-extrabold mt-0.5" style={{ color: `var(--${tone === "green" ? "green" : tone === "amber" ? "accent" : "primary"})` }}>
                {v} <span className="text-[11px]" style={{ color: "var(--muted)" }}>{u}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="px-4 py-3 flex gap-2.5 flex-wrap" style={{ borderBottom: "1px solid var(--line)" }}>
          <div className="relative flex-1 min-w-[220px]">
            <Search size={15} className="absolute top-1/2 -translate-y-1/2 start-2.5" style={{ color: "var(--muted)" }} />
            <input data-global-search className="field" style={{ paddingInlineStart: 30 }} placeholder="ابحث برقم الطلب أو اسم الطالب… (Ctrl+F)" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="field w-auto min-w-[180px]" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">كل الحالات</option>
            {ORDER_STATUS.map((s) => (
              <option key={s.key} value={s.key}>{s.label}</option>
            ))}
          </select>
          <span className="badge"><Filter size={12} /> {orders.length} نتيجة</span>
        </div>

        {orders.length ? (
          <div className="scroll" style={{ maxHeight: "58vh" }}>
            <table className="ledger">
              <thead>
                <tr>
                  <th>رقم الطلب</th>
                  <th>التاريخ</th>
                  <th>الطالب</th>
                  <th>البنود</th>
                  <th>أوراق</th>
                  <th>الخصم</th>
                  <th>الإجمالي</th>
                  <th>الربح</th>
                  <th>الحالة</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o: any) => (
                  <tr key={o.id}>
                    <td className="mono font-bold">{o.orderNo}</td>
                    <td className="text-[12px]">
                      {dateAr(o.createdAt)}
                      <span className="block stamp">{timeAr(o.createdAt)}</span>
                    </td>
                    <td className="font-semibold">{o.studentName ?? <span style={{ color: "var(--muted)" }}>—</span>}</td>
                    <td className="mono">{o.items?.length ?? 0}</td>
                    <td className="mono">{o.items?.reduce((a: number, i: any) => a + (i.sheets ?? 0) * (i.qty ?? 1), 0) ?? 0}</td>
                    <td className="mono" style={{ color: Number(o.discountAmount) ? "var(--red)" : "var(--muted)" }}>
                      {egp(Number(o.discountAmount))}
                    </td>
                    <td className="mono font-extrabold" style={{ color: "var(--accent)" }}>{egp(Number(o.total))}</td>
                    <td className="mono" style={{ color: "var(--green)" }}>{egp(Number(o.profit))}</td>
                    <td><StatusPill tone={statusTone(o.status)}>{statusLabel(o.status)}</StatusPill></td>
                    <td>
                      <div className="flex gap-1">
                        <button className="btn btn-ghost btn-sm" title="تفاصيل" onClick={() => setDetail(o)}>
                          <Eye size={14} />
                        </button>
                        <button className="btn btn-ghost btn-sm" title="تأكيد" onClick={() => setStatusFor(o, "completed")} disabled={busy}>
                          <CheckCircle2 size={14} />
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          title="حذف"
                          onClick={async () => {
                            try {
                              await action({ action: "deleteOrder", id: o.id });
                              await refresh();
                              toast("تم حذف الطلب", "ok");
                            } catch (e) {
                              toast(e instanceof Error ? e.message : "تعذّر الحذف", "err");
                            }
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <Empty
              title="لا توجد طلبات مطابقة"
              hint="ابدأ بإضافة بنود من الكتيّب وتأكيد البيع"
              action={
                <button className="btn btn-accent" onClick={() => setBasketOpen(true)}>
                  <ShoppingCart size={14} /> فتح الكتيّب
                </button>
              }
            />
          </div>
        )}
      </section>

      <OrderDetail order={detail} onClose={() => setDetail(null)} onStatus={setStatusFor} busy={busy} />
    </div>
  );
}

function OrderDetail({ order, onClose, onStatus, busy }: any) {
  const { data } = useApp();
  if (!order) return null;
  const items = order.items ?? [];

  return (
    <Modal
      open={!!order}
      onClose={onClose}
      title={`إيصال طلب ${order.orderNo}`}
      sub={`${order.studentName ?? "بدون اسم"} · ${dateAr(order.createdAt)} ${timeAr(order.createdAt)}`}
      width={760}
      footer={
        <>
          <span className="stamp">ORDER TICKET · إيصال مطبعة</span>
          <button className="btn ms-auto" onClick={onClose}>إغلاق</button>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={14} /> طباعة الإيصال
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        {[
          ["الإجمالي", egp(Number(order.total)), "ج.م"],
          ["الخصم", egp(Number(order.discountAmount)), "ج.م"],
          ["تكلفة المواد", egp(Number(order.materialCost)), "ج.م"],
          ["الربح", egp(Number(order.profit)), "ج.م"],
        ].map(([l, v, u]) => (
          <div key={l} className="p-2.5" style={{ background: "var(--card-2)", border: "1px solid var(--line)", borderRadius: 3 }}>
            <div className="stamp">{l}</div>
            <div className="mono text-[17px] font-extrabold mt-0.5">{v} <span className="text-[10px]">{u}</span></div>
          </div>
        ))}
      </div>

      <table className="ledger">
        <thead>
          <tr>
            <th>البند</th>
            <th>المادة</th>
            <th>المعلّم</th>
            <th>كمية</th>
            <th>أوراق</th>
            <th>وحدة</th>
            <th>الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i: any) => (
            <tr key={i.id}>
              <td className="font-semibold">{i.label}</td>
              <td className="text-[12px]">{i.subject ?? "—"}</td>
              <td className="text-[12px]">{i.teacher ?? "—"}</td>
              <td className="mono">{i.qty}</td>
              <td className="mono">{(i.sheets ?? 0) * (i.qty ?? 1)}</td>
              <td className="mono">{egp(Number(i.unitPrice))}</td>
              <td className="mono font-bold">{egp(Number(i.lineTotal))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="stamp mt-4 mb-1.5">STATUS FLOW · تدفق الحالة</p>
      <div className="flex flex-wrap gap-1.5">
        {ORDER_STATUS.map((s) => (
          <button
            key={s.key}
            className={`btn btn-sm ${order.status === s.key ? "btn-primary" : ""}`}
            disabled={busy}
            onClick={() => onStatus(order, s.key)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="text-[11.5px] mt-2" style={{ color: "var(--muted)" }}>
        تأكيد «مكتمل / تم التسليم» يُنشئ سجل مبيعات ويخصم الأوراق والأغلفة من المخزون مرة واحدة فقط.
      </p>

      {order.notes ? (
        <p className="mt-3 text-[12.5px] p-2.5" style={{ background: "rgba(59,130,246,.09)", border: "1px solid rgba(59,130,246,.3)", borderRadius: 3 }}>
          ملاحظات: {order.notes}
        </p>
      ) : null}

      <div className="mt-4 pt-3 flex items-center gap-2" style={{ borderTop: "1px dashed var(--line-strong)" }}>
        <Badge tone="blue">{data?.library?.name}</Badge>
        <Badge>{data?.library?.phone}</Badge>
        <span className="stamp ms-auto">شكراً لتعاملكم معنا</span>
      </div>
    </Modal>
  );
}
