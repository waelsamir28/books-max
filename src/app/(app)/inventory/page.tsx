"use client";

import { useMemo, useState } from "react";
import { PackagePlus, ArrowDownToLine, ArrowUpFromLine, SlidersHorizontal, AlertTriangle } from "lucide-react";
import { useApp, egp, relTime } from "@/lib/store";
import { Band, Badge, Modal, Spinner, Empty, Field } from "@/components/ui";

const CAT: Record<string, string> = {
  paper: "ورق",
  cover: "أغلفة",
  finishing: "تشطيبات",
  binding: "تجليد",
  other: "أخرى",
};

export default function InventoryPage() {
  const { data, loading, action, refresh, toast } = useApp();
  const [filter, setFilter] = useState("");
  const [txn, setTxn] = useState<any>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  const materials = data?.materials ?? [];
  const valuation = materials.reduce((a: number, m: any) => a + Number(m.stock) * Number(m.unitCost), 0);
  const low = materials.filter((m: any) => Number(m.stock) <= Number(m.minStock));
  const txns = data?.invTxns ?? [];

  const shown = useMemo(
    () => materials.filter((m: any) => (filter ? m.category === filter : true)),
    [materials, filter],
  );

  if (loading) return <Spinner label="جارٍ تحميل المخزون…" />;

  return (
    <div className="pb-10 grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-4">
      <section className="card overflow-hidden">
        <Band idx="٠٧" title="المخزون والمواد" sub={`INVENTORY · ${materials.length} مادة`}>
          <button className="btn btn-primary btn-sm" onClick={() => setAdding(true)}>
            <PackagePlus size={14} /> مادة جديدة
          </button>
        </Band>

        <div className="flex flex-wrap" style={{ borderBottom: "1px solid var(--line)", background: "var(--card-2)" }}>
          {[
            ["قيمة المخزون", egp(valuation), "ج.م", "var(--primary)"],
            ["عدد المواد", String(materials.length), "مادة", "var(--accent)"],
            ["تحت الحد الأدنى", String(low.length), "مادة", low.length ? "var(--red)" : "var(--green)"],
          ].map(([l, v, u, c]) => (
            <div key={l} className="px-5 py-3 flex-1 min-w-[160px]" style={{ borderInlineStart: "1px solid var(--line)" }}>
              <div className="stamp">{l}</div>
              <div className="mono text-[22px] font-extrabold mt-0.5" style={{ color: c }}>
                {v} <span className="text-[11px]" style={{ color: "var(--muted)" }}>{u}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="px-4 py-2.5 flex gap-1.5 flex-wrap" style={{ borderBottom: "1px solid var(--line)" }}>
          {[["", "الكل"], ["paper", "ورق"], ["cover", "أغلفة"], ["binding", "تجليد"], ["finishing", "تشطيبات"]].map(([k, l]) => (
            <button key={k} className={`btn btn-sm ${filter === k ? "btn-primary" : ""}`} onClick={() => setFilter(k)}>
              {l}
            </button>
          ))}
        </div>

        {shown.length ? (
          <div className="scroll" style={{ maxHeight: "56vh" }}>
            <table className="ledger">
              <thead>
                <tr>
                  <th>المادة</th>
                  <th>التصنيف</th>
                  <th>المخزون</th>
                  <th>الحد الأدنى</th>
                  <th>سعر الوحدة</th>
                  <th>القيمة</th>
                  <th>الحالة</th>
                  <th>حركات</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((m: any) => {
                  const stock = Number(m.stock);
                  const min = Number(m.minStock);
                  const pct = Math.min(100, (stock / Math.max(min * 2, 1)) * 100);
                  const isLow = stock <= min;
                  return (
                    <tr key={m.id}>
                      <td className="font-semibold">
                        {m.name}
                        <span className="block stamp">{m.unit}</span>
                      </td>
                      <td><Badge>{CAT[m.category] ?? m.category}</Badge></td>
                      <td className="mono font-bold" style={{ color: isLow ? "var(--red)" : "var(--text)" }}>{stock}</td>
                      <td className="mono" style={{ color: "var(--muted)" }}>{min}</td>
                      <td className="mono">{egp(Number(m.unitCost))}</td>
                      <td className="mono font-bold">{egp(stock * Number(m.unitCost))}</td>
                      <td style={{ minWidth: 130 }}>
                        <div className="h-[6px] rounded-[2px] overflow-hidden" style={{ background: "var(--card-2)" }}>
                          <div className="h-full" style={{ width: `${pct}%`, background: isLow ? "var(--red)" : "var(--green)", transition: "width .4s cubic-bezier(.2,.8,.2,1)" }} />
                        </div>
                        <span className="stamp">{isLow ? "LOW STOCK" : "OK"}</span>
                      </td>
                      <td>
                        <div className="flex gap-1">
                          <button className="btn btn-ghost btn-sm" title="شراء / إضافة" onClick={() => setTxn({ mat: m, type: "purchase" })}>
                            <ArrowDownToLine size={13} />
                          </button>
                          <button className="btn btn-ghost btn-sm" title="استهلاك" onClick={() => setTxn({ mat: m, type: "consume" })}>
                            <ArrowUpFromLine size={13} />
                          </button>
                          <button className="btn btn-ghost btn-sm" title="تسوية" onClick={() => setTxn({ mat: m, type: "adjust" })}>
                            <SlidersHorizontal size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <Empty title="لا توجد مواد في هذا التصنيف" />
          </div>
        )}
      </section>

      <div className="flex flex-col gap-4">
        <section className="card overflow-hidden">
          <Band idx="A" title="تنبيهات" sub="ALERTS" />
          <div className="p-3 flex flex-col gap-2">
            {low.length ? (
              low.map((m: any) => (
                <div key={m.id} className="flex items-center gap-2 p-2" style={{ border: "1px solid rgba(239,68,68,.35)", borderRadius: 3, background: "rgba(239,68,68,.08)" }}>
                  <AlertTriangle size={14} style={{ color: "var(--red)" }} />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold truncate">{m.name}</p>
                    <p className="mono text-[11px]" style={{ color: "var(--muted)" }}>{m.stock} / {m.minStock} {m.unit}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-[12.5px] py-4 text-center" style={{ color: "var(--muted)" }}>كل المواد متوفرة فوق الحد الأدنى.</p>
            )}
          </div>
        </section>

        <section className="card overflow-hidden">
          <Band idx="B" title="آخر الحركات" sub="TRANSACTIONS" />
          <div className="p-3 scroll" style={{ maxHeight: 360 }}>
            {txns.length ? (
              txns.map((t: any) => {
                const mat = materials.find((m: any) => m.id === t.materialId);
                return (
                  <div key={t.id} className="py-2" style={{ borderBottom: "1px solid var(--line)" }}>
                    <div className="flex items-center gap-2">
                      <Badge tone={t.type === "purchase" ? "green" : t.type === "consume" ? "red" : "blue"}>
                        {t.type === "purchase" ? "توريد" : t.type === "consume" ? "استهلاك" : "تسوية"}
                      </Badge>
                      <span className="mono text-[12.5px] font-bold">{t.type === "consume" ? "−" : "+"}{Number(t.qty)}</span>
                      <span className="text-[12px] ms-auto truncate">{mat?.name ?? "مادة محذوفة"}</span>
                    </div>
                    <p className="stamp mt-0.5">{relTime(t.createdAt)} {t.note ? `· ${t.note}` : ""}</p>
                  </div>
                );
              })
            ) : (
              <p className="text-[12.5px] text-center py-6" style={{ color: "var(--muted)" }}>لا توجد حركات.</p>
            )}
          </div>
        </section>
      </div>

      <TxnModal state={txn} onClose={() => setTxn(null)} onDone={async () => { await refresh(); }} />
      <AddMaterial open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function TxnModal({ state, onClose, onDone }: any) {
  const { action, toast } = useApp();
  const [qty, setQty] = useState("");
  const [cost, setCost] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const type = state?.type ?? "purchase";
  const title = type === "purchase" ? "توريد / شراء" : type === "consume" ? "استهلاك" : "تسوية جردية";

  const submit = async () => {
    const n = Number(qty);
    if (!Number.isFinite(n)) return toast("أدخل كمية صحيحة", "err");
    setBusy(true);
    try {
      await action({ action: "materialTxn", materialId: state.mat.id, type, qty: n, cost: cost || null, note: note || null });
      await onDone();
      toast(`تم تسجيل ${title} — ${state.mat.name}`, "ok");
      setQty("");
      setCost("");
      setNote("");
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "فشل التسجيل", "err");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={!!state}
      onClose={onClose}
      title={`${title} — ${state?.mat?.name ?? ""}`}
      sub="INVENTORY TRANSACTION · يُخصم المخزون عند التأكيد فقط"
      width={520}
      footer={
        <>
          <button className="btn ms-auto" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? "جارٍ التسجيل…" : "تسجيل الحركة"}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="الكمية" latin="QTY">
          <input className="field mono" type="number" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
        </Field>
        <Field label="سعر الوحدة (اختياري)" latin="UNIT COST">
          <input className="field mono" type="number" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} placeholder={state?.mat?.unitCost ?? ""} />
        </Field>
        <Field label="ملاحظة" latin="NOTE" className="col-span-2">
          <input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثال: فاتورة توريد 12/5" />
        </Field>
      </div>
      <div className="mt-3 p-2.5 rounded-[3px] text-[12px]" style={{ background: "var(--card-2)", border: "1px solid var(--line)" }}>
        الرصيد الحالي: <span className="mono font-bold">{state?.mat?.stock}</span> {state?.mat?.unit} — الحد الأدنى{" "}
        <span className="mono">{state?.mat?.minStock}</span>
      </div>
    </Modal>
  );
}

function AddMaterial({ open, onClose }: any) {
  const { action, refresh, toast } = useApp();
  const [form, setForm] = useState({ name: "", category: "paper", unit: "ورقة", stock: "0", minStock: "0", unitCost: "0" });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.name.trim()) return toast("اسم المادة مطلوب", "err");
    setBusy(true);
    try {
      await action({ action: "createMaterial", ...form });
      await refresh();
      toast("تمت إضافة المادة", "ok");
      setForm({ name: "", category: "paper", unit: "ورقة", stock: "0", minStock: "0", unitCost: "0" });
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "فشل الإضافة", "err");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="إضافة مادة جديدة"
      sub="NEW MATERIAL"
      width={540}
      footer={
        <>
          <button className="btn ms-auto" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>إضافة</button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="اسم المادة" latin="NAME" className="col-span-2">
          <input className="field" value={form.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="التصنيف" latin="CATEGORY">
          <select className="field" value={form.category} onChange={(e) => set("category", e.target.value)}>
            <option value="paper">ورق</option>
            <option value="cover">أغلفة</option>
            <option value="binding">تجليد</option>
            <option value="finishing">تشطيبات</option>
            <option value="other">أخرى</option>
          </select>
        </Field>
        <Field label="الوحدة" latin="UNIT">
          <input className="field" value={form.unit} onChange={(e) => set("unit", e.target.value)} />
        </Field>
        <Field label="الرصيد الافتتاحي" latin="OPENING STOCK">
          <input className="field mono" type="number" value={form.stock} onChange={(e) => set("stock", e.target.value)} />
        </Field>
        <Field label="الحد الأدنى" latin="MIN STOCK">
          <input className="field mono" type="number" value={form.minStock} onChange={(e) => set("minStock", e.target.value)} />
        </Field>
        <Field label="تكلفة الوحدة" latin="UNIT COST" className="col-span-2">
          <input className="field mono" type="number" step="0.01" value={form.unitCost} onChange={(e) => set("unitCost", e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
