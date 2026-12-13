"use client";

import { useEffect, useState } from "react";
import { Save, DatabaseBackup, ShieldCheck, Download, Moon, Sun, Phone, User } from "lucide-react";
import { useApp, egp, dateAr, relTime } from "@/lib/store";
import { Band, Badge, Spinner, Field } from "@/components/ui";
import { calcPrice, DEFAULT_PRICING, type PricingConfig } from "@/lib/pricing";

export default function SettingsPage() {
  const { data, loading, action, refresh, toast, theme, toggleTheme } = useApp();
  const [lib, setLib] = useState<any>(null);
  const [pricing, setPricing] = useState<PricingConfig | null>(null);
  const [backups, setBackups] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [sample, setSample] = useState(120);

  useEffect(() => {
    if (data && !lib) {
      setLib({ ...data.library });
      setPricing({ ...DEFAULT_PRICING, ...data.pricing });
    }
  }, [data, lib]);

  const loadBackups = async () => {
    try {
      const res = await fetch("/api/backup", { cache: "no-store" });
      const json = await res.json();
      setBackups(json.backups ?? []);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    loadBackups();
  }, []);

  if (loading || !lib || !pricing) return <Spinner label="جارٍ تحميل الإعدادات…" />;

  const setP = (patch: Partial<PricingConfig>) => setPricing((p) => ({ ...(p as PricingConfig), ...patch }));

  const saveAll = async () => {
    setBusy(true);
    try {
      await action({ action: "saveSettings", settings: { library: lib, pricing, theme } });
      await refresh();
      toast("تم حفظ الإعدادات ومحرك التسعير", "ok");
    } catch (e) {
      toast(e instanceof Error ? e.message : "فشل الحفظ", "err");
    } finally {
      setBusy(false);
    }
  };

  const makeBackup = async () => {
    setBusy(true);
    try {
      const res = await action({ action: "createBackup" });
      toast(`تم إنشاء نسخة احتياطية (${Math.round((res.bytes ?? 0) / 1024)} كيلوبايت)`, "ok");
      await loadBackups();
      await refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : "فشل النسخ الاحتياطي", "err");
    } finally {
      setBusy(false);
    }
  };

  const sampleCalc = calcPrice({ pages: sample, mode: "bw", duplex: true, bindingKey: null, config: pricing });

  return (
    <div className="pb-10 grid grid-cols-1 xl:grid-cols-[1fr_400px] gap-4">
      <div className="flex flex-col gap-4">
        {/* general */}
        <section className="card overflow-hidden">
          <Band idx="٠٩" title="الإعدادات العامة" sub="GENERAL SETTINGS">
            <button className={`btn btn-sm ${theme === "dark" ? "btn-accent" : ""}`} onClick={toggleTheme}>
              {theme === "dark" ? <Sun size={13} /> : <Moon size={13} />}
              {theme === "dark" ? "فاتح" : "داكن"}
            </button>
          </Band>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="اسم المكتبة" latin="LIBRARY NAME">
              <input className="field" value={lib.name ?? ""} onChange={(e) => setLib((l: any) => ({ ...l, name: e.target.value }))} />
            </Field>
            <Field label="تليفون المكتبة" latin="PHONE">
              <input className="field mono" dir="ltr" value={lib.phone ?? ""} onChange={(e) => setLib((l: any) => ({ ...l, phone: e.target.value }))} />
            </Field>
            <Field label="العام الدراسي الافتراضي" latin="ACADEMIC YEAR">
              <input className="field mono" value={lib.academicYear ?? ""} onChange={(e) => setLib((l: any) => ({ ...l, academicYear: e.target.value }))} />
            </Field>
            <Field label="اللغة والإقليم" latin="LOCALE">
              <input className="field mono" value={lib.language ?? "ar-EG"} onChange={(e) => setLib((l: any) => ({ ...l, language: e.target.value }))} />
            </Field>
            <div className="sm:col-span-2 flex items-center gap-2 p-2.5 rounded-[3px]" style={{ background: "var(--card-2)", border: "1px solid var(--line)" }}>
              <User size={15} style={{ color: "var(--accent)" }} />
              <span className="text-[12.5px] font-bold">المطوّر والدعم الفني:</span>
              <span className="text-[12.5px]">{lib.developer}</span>
              <a href={`tel:${lib.phone}`} className="mono text-[12.5px] font-bold flex items-center gap-1" style={{ color: "var(--accent)" }}>
                <Phone size={12} /> {lib.phone}
              </a>
            </div>
            <div className="sm:col-span-2 flex gap-2">
              <button className="btn btn-primary" onClick={saveAll} disabled={busy}>
                <Save size={14} /> {busy ? "جارٍ الحفظ…" : "حفظ كل الإعدادات"}
              </button>
            </div>
          </div>
        </section>

        {/* pricing engine */}
        <section className="card overflow-hidden">
          <Band idx="١٠" title="محرك التسعير الذكي" sub="SMART PRICING ENGINE">
            <Badge tone="amber">EGP</Badge>
          </Band>
          <div className="p-4">
            <p className="stamp mb-2">RATES · أسعار الطباعة (جنيه للصفحة)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  ["bwSingle", "أبيض وأسود · وجه"],
                  ["bwDuplex", "أبيض وأسود · وجهان"],
                  ["colorSingle", "ملوّن · وجه"],
                  ["colorDuplex", "ملوّن · وجهان"],
                ] as [keyof PricingConfig["rates"], string][]
              ).map(([k, l]) => (
                <Field key={k} label={l} latin={k}>
                  <input
                    className="field mono"
                    type="number"
                    step="0.05"
                    min={0}
                    value={pricing.rates[k]}
                    onChange={(e) => setP({ rates: { ...pricing.rates, [k]: Number(e.target.value) } })}
                  />
                </Field>
              ))}
            </div>

            <p className="stamp mt-5 mb-2">BINDING · قواعد التجليد بعدد الأوراق</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {pricing.binding.map((b, i) => (
                <div key={b.key} className="p-3 rounded-[3px]" style={{ border: "1px solid var(--line)", background: "var(--card-2)" }}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[13px] font-extrabold">{b.label}</span>
                    <span className="stamp ms-auto">{b.key}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="حتى (ورقة)" latin="MAX">
                      <input
                        className="field mono"
                        type="number"
                        value={b.maxSheets >= 9999 ? "" : b.maxSheets}
                        placeholder="∞"
                        onChange={(e) => {
                          const binding = [...pricing.binding];
                          binding[i] = { ...b, maxSheets: e.target.value === "" ? 9999 : Number(e.target.value) };
                          setP({ binding });
                        }}
                      />
                    </Field>
                    <Field label="السعر" latin="EGP">
                      <input
                        className="field mono"
                        type="number"
                        value={b.price}
                        onChange={(e) => {
                          const binding = [...pricing.binding];
                          binding[i] = { ...b, price: Number(e.target.value) };
                          setP({ binding });
                        }}
                      />
                    </Field>
                  </div>
                </div>
              ))}
            </div>

            <p className="stamp mt-5 mb-2">COVERS & FINISHING · الأغلفة والتشطيبات</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  ["plastic", "غلاف بلاستيك"],
                  ["cardboard", "غلاف كرتون"],
                  ["staple", "تدبيس"],
                ] as [keyof PricingConfig["covers"], string][]
              ).map(([k, l]) => (
                <Field key={k} label={l} latin="EGP">
                  <input
                    className="field mono"
                    type="number"
                    step="0.5"
                    value={pricing.covers[k]}
                    onChange={(e) => setP({ covers: { ...pricing.covers, [k]: Number(e.target.value) } })}
                  />
                </Field>
              ))}
              <Field label="تكلفة ورقة A4/80" latin="PAPER EGP">
                <input
                  className="field mono"
                  type="number"
                  step="0.05"
                  value={pricing.paper.a480}
                  onChange={(e) => setP({ paper: { ...pricing.paper, a480: Number(e.target.value) } })}
                />
              </Field>
            </div>

            <p className="stamp mt-5 mb-2">DISCOUNTS & ROUNDING · الخصومات والتقريب</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Field label="خصم المعلم %" latin="TEACHER">
                <input className="field mono" type="number" value={pricing.discounts.teacherDefault} onChange={(e) => setP({ discounts: { ...pricing.discounts, teacherDefault: Number(e.target.value) } })} />
              </Field>
              <Field label="حد الخصم الجماعي" latin="QTY">
                <input className="field mono" type="number" value={pricing.discounts.bulkQty} onChange={(e) => setP({ discounts: { ...pricing.discounts, bulkQty: Number(e.target.value) } })} />
              </Field>
              <Field label="نسبة الخصم الجماعي %" latin="PCT">
                <input className="field mono" type="number" value={pricing.discounts.bulkPct} onChange={(e) => setP({ discounts: { ...pricing.discounts, bulkPct: Number(e.target.value) } })} />
              </Field>
              <Field label="نوع التقريب" latin="ROUNDING">
                <select className="field" value={pricing.rounding.mode} onChange={(e) => setP({ rounding: { ...pricing.rounding, mode: e.target.value as any } })}>
                  <option value="none">بدون تقريب</option>
                  <option value="one">أقرب 1 جنيه</option>
                  <option value="five">أقرب 5 جنيهات</option>
                  <option value="custom">خط مخصص</option>
                </select>
              </Field>
              {pricing.rounding.mode === "custom" ? (
                <Field label="خط التقريب" latin="STEP">
                  <input className="field mono" type="number" min={1} value={pricing.rounding.step} onChange={(e) => setP({ rounding: { ...pricing.rounding, step: Number(e.target.value) } })} />
                </Field>
              ) : null}
            </div>

            {/* live sample */}
            <div className="mt-5 p-3 rounded-[3px]" style={{ background: "var(--card-2)", border: "1px solid var(--line)" }}>
              <div className="flex items-center gap-3 flex-wrap">
                <span className="stamp">LIVE SAMPLE · حساب تجريبي</span>
                <input className="field mono w-24" type="number" min={1} value={sample} onChange={(e) => setSample(Number(e.target.value))} />
                <span className="text-[12.5px]" style={{ color: "var(--muted)" }}>صفحة — أبيض وأسود — وجهان</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-3">
                {[
                  ["أوراق", String(sampleCalc.sheets)],
                  ["طباعة", egp(sampleCalc.printCost)],
                  ["تجليد", egp(sampleCalc.bindingCost)],
                  ["إجمالي قبل التقريب", egp(sampleCalc.subtotal)],
                  ["الإجمالي بعد التقريب", egp(sampleCalc.total)],
                ].map(([l, v]) => (
                  <div key={l}>
                    <div className="mono text-[17px] font-extrabold" style={{ color: "var(--accent)" }}>{v}</div>
                    <div className="stamp">{l}</div>
                  </div>
                ))}
              </div>
            </div>

            <button className="btn btn-primary mt-4" onClick={saveAll} disabled={busy}>
              <Save size={14} /> حفظ محرك التسعير
            </button>
          </div>
        </section>
      </div>

      {/* backup column */}
      <div className="flex flex-col gap-4">
        <section className="card overflow-hidden">
          <Band idx="١١" title="النسخ الاحتياطي" sub="BACKUP & RESTORE" />
          <div className="p-4 flex flex-col gap-3">
            <div className="p-3 rounded-[3px]" style={{ background: "rgba(59,130,246,.09)", border: "1px solid rgba(59,130,246,.3)" }}>
              <div className="flex items-center gap-2">
                <ShieldCheck size={15} style={{ color: "var(--primary)" }} />
                <span className="text-[12.5px] font-extrabold">نسخ متماسك للقاعدة والبيانات</span>
              </div>
              <p className="text-[11.5px] mt-1 leading-relaxed" style={{ color: "var(--muted)" }}>
                تُصدَّر الإعدادات والكتب والأجزاء والطلبات والمخزون في ملف JSON واحد بمعاملة واحدة — دون نسخ ملف قاعدة نشط مباشرة.
              </p>
            </div>

            <button className="btn btn-primary" onClick={makeBackup} disabled={busy}>
              <DatabaseBackup size={14} /> {busy ? "جارٍ النسخ…" : "إنشاء نسخة احتياطية الآن"}
            </button>

            <div className="flex items-center gap-2">
              <span className="stamp">LAST RUN</span>
              <span className="text-[12px] mono">{data?.backup?.lastRun ? relTime(data.backup.lastRun) : "لم تُنشأ بعد"}</span>
            </div>

            <div className="scroll" style={{ maxHeight: 320 }}>
              {backups.length ? (
                backups.map((b) => (
                  <div key={b.name} className="flex items-center gap-2 py-2" style={{ borderBottom: "1px solid var(--line)" }}>
                    <DatabaseBackup size={14} style={{ color: "var(--accent)" }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11.5px] mono truncate" title={b.name}>{b.name}</p>
                      <p className="stamp">{Math.round(b.size / 1024)} KB · {dateAr(b.createdAt)}</p>
                    </div>
                    <a className="btn btn-ghost btn-sm" href={`/api/backup?name=${encodeURIComponent(b.name)}`} title="تنزيل">
                      <Download size={13} />
                    </a>
                  </div>
                ))
              ) : (
                <p className="text-[12.5px] text-center py-6" style={{ color: "var(--muted)" }}>لا توجد نسخ بعد.</p>
              )}
            </div>

            <button className="btn" onClick={loadBackups}>
              تحديث القائمة
            </button>
          </div>
        </section>

        <section className="card overflow-hidden">
          <Band idx="١٢" title="البنية والأمان" sub="ARCHITECTURE" />
          <div className="p-4 text-[12.5px] leading-relaxed flex flex-col gap-2" style={{ color: "var(--muted)" }}>
            <p>
              <strong style={{ color: "var(--text)" }}>وضع الحاسوب الواحد:</strong> قاعدة بيانات محلية (SQLite/PostgreSQL) مع معاملات ومفاتيح أساسية وفهارس وعلاقات مرجعية.
            </p>
            <p>
              <strong style={{ color: "var(--text)" }}>وضع الحواسيب المتعددة:</strong> قاعدة مركزية + واجهة API ومصادقة عميل ومزامنة محكومة — وليس مجلد شبكة يشترك فيه ملف SQLite.
            </p>
            <p>
              <strong style={{ color: "var(--text)" }}>حماية الملفات:</strong> تُخزَّن ملفات PDF باسم معرّف فريد داخل مجلد التطبيق، ويُحفظ الاسم الأصلي كبيانات وصفية فقط، مع الاحتفاظ بنسخ الملفات السابقة عند الاستبدال.
            </p>
            <p>
              <strong style={{ color: "var(--text)" }}>السجلات:</strong> كل عملية تُدوَّن في سجل النشاط مع الوقت والتفاصيل.
            </p>
            <div className="mt-1 p-2.5 rounded-[3px]" style={{ background: "var(--card-2)", border: "1px solid var(--line)" }}>
              <span className="stamp">KEYBOARD SHORTCUTS</span>
              <p className="mono text-[11.5px] mt-1">Ctrl+O استيراد · Ctrl+F بحث · Ctrl+P طباعة · Esc إغلاق · ←/→ تنقّل الصفحات</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
