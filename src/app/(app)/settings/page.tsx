"use client";

import { useEffect, useRef, useState } from "react";
import { Save, DatabaseBackup, ShieldCheck, Download, Moon, Sun, Phone, User, RefreshCw, ExternalLink, Sparkles, Info, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { useApp, egp, dateAr, relTime } from "@/lib/store";
import { Band, Badge, Spinner, Field } from "@/components/ui";
import { calcPrice, DEFAULT_PRICING, type PricingConfig } from "@/lib/pricing";
import { APP_VERSION, APP_NAME, RELEASES_URL } from "@/lib/version";

type UpdateState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "available"; latestVersion: string; releaseName: string; body: string; htmlUrl: string; downloadUrl?: string | null }
  | { status: "upToDate"; latestVersion: string }
  | { status: "error"; message: string };

export default function SettingsPage() {
  const { data, loading, action, refresh, toast, theme, toggleTheme } = useApp();
  const [lib, setLib] = useState<any>(null);
  const [pricing, setPricing] = useState<PricingConfig | null>(null);
  const [backups, setBackups] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [sample, setSample] = useState(120);
  const [update, setUpdate] = useState<UpdateState>({ status: "idle" });
  const [desktopVersion, setDesktopVersion] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== "undefined" && !!(window as any).algDesktop);
  const [runAtStartup, setRunAtStartup] = useState<boolean | null>(null);
  const desktopRef = useRef<any>(null);

  // Detect desktop bridge (WebView2 host injects window.algDesktop)
  useEffect(() => {
    const w = window as any;
    const attach = () => {
      const bridge = w.algDesktop;
      if (!bridge) return false;
      desktopRef.current = bridge;
      const off = bridge.onMessage?.((msg: any) => {
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "version" && typeof msg.version === "string") {
          setDesktopVersion(msg.version);
        }
        if (msg.type === "updateStatus") {
          if (msg.status === "checking") setUpdate({ status: "checking" });
          else if (msg.status === "available") {
            setUpdate({
              status: "available",
              latestVersion: msg.latestVersion || "",
              releaseName: msg.releaseName || "",
              body: msg.body || "",
              htmlUrl: msg.url || RELEASES_URL,
              downloadUrl: msg.downloadUrl || null,
            });
          } else if (msg.status === "none") {
            setUpdate({ status: "upToDate", latestVersion: msg.latestVersion || APP_VERSION });
          } else if (msg.status === "error") {
            setUpdate({ status: "error", message: msg.message || "تعذّر التحقق من التحديثات" });
          }
        }
        if (msg.type === "runAtStartup" && typeof msg.value === "boolean") {
          setRunAtStartup(msg.value);
        }
      });
      try { bridge.getVersion?.(); } catch {}
      try { bridge.getRunAtStartup?.(); } catch {}
      return () => { try { off?.(); } catch {} };
    };

    // bridge may be injected before or after hydration
    const cleanup = attach();
    if (cleanup) return cleanup;
    const t = window.setInterval(() => {
      const c = attach();
      if (c) {
        window.clearInterval(t);
        setIsDesktop(true);
      }
    }, 500);
    return () => window.clearInterval(t);
  }, []);

  const checkForUpdates = async () => {
    // If running inside desktop host, delegate to native updater (which shows native dialog)
    const bridge = desktopRef.current || (window as any).algDesktop;
    if (bridge?.checkForUpdates) {
      setUpdate({ status: "checking" });
      try { bridge.checkForUpdates(); } catch {
        // fall through to web check
      }
      // The native side will push status messages back; also do a web check as fallback display after a moment
      return;
    }

    setUpdate({ status: "checking" });
    try {
      const res = await fetch("/api/update", { cache: "no-store" });
      const json = await res.json();
      if (!json.ok) {
        setUpdate({ status: "error", message: json.error || "تعذّر التحقق من التحديثات" });
        return;
      }
      if (json.updateAvailable) {
        setUpdate({
          status: "available",
          latestVersion: json.latestVersion,
          releaseName: json.releaseName || json.tagName,
          body: json.body || "",
          htmlUrl: json.htmlUrl || RELEASES_URL,
          downloadUrl: json.downloadUrl || null,
        });
      } else {
        setUpdate({ status: "upToDate", latestVersion: json.latestVersion || APP_VERSION });
      }
    } catch (e) {
      setUpdate({ status: "error", message: e instanceof Error ? e.message : "تعذّر الاتصال بالخادم" });
    }
  };

  const [prevData, setPrevData] = useState<any>(null);
  if (data && data !== prevData) {
    setPrevData(data);
    if (!lib) setLib({ ...data.library });
    if (!pricing) setPricing({ ...DEFAULT_PRICING, ...data.pricing });
  }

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
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/backup", { cache: "no-store" });
        const json = await res.json();
        if (!cancelled) setBackups(json.backups ?? []);
      } catch {
        /* ignore */
      }
    })();
    return () => { cancelled = true; };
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
          <Band idx="١١" title="حول البرنامج والتحديثات" sub="ABOUT & UPDATES" />
          <div className="p-4 flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-[10px] flex items-center justify-center shrink-0" style={{ background: "linear-gradient(135deg,#1A2540,#0B1120)", border: "1px solid #334155" }}>
                <svg width="34" height="34" viewBox="0 0 512 512" fill="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="ab-g1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#7DD3FC"/><stop offset="100%" stopColor="#38BDF8"/></linearGradient>
                    <linearGradient id="ab-g2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#38BDF8"/><stop offset="100%" stopColor="#6366F1"/></linearGradient>
                    <linearGradient id="ab-g3" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#6366F1"/><stop offset="100%" stopColor="#818CF8"/></linearGradient>
                  </defs>
                  <path d="M256 356 L256 228 C228 214 182 206 132 214 C122 216 114 224 114 234 L114 348 C114 358 122 366 132 364 C182 356 228 364 256 378 Z" fill="#2A3A52" stroke="#475569" strokeWidth="2"/>
                  <path d="M256 356 L256 228 C284 214 330 206 380 214 C390 216 398 224 398 234 L398 348 C398 358 390 366 380 364 C330 356 284 364 256 378 Z" fill="#344766" stroke="#5B6F8A" strokeWidth="2"/>
                  <path d="M256 228 L256 378" stroke="#64748B" strokeWidth="2.5" strokeLinecap="round"/>
                  <path d="M318 188 L382 142 C390 136 402 138 408 146 L438 196 C444 206 440 218 430 222 L362 252 C350 256 338 250 334 238 Z" fill="url(#ab-g3)" opacity="0.55"/>
                  <path d="M286 228 L356 168 C364 160 378 160 386 168 L426 224 C432 234 428 248 418 254 L344 292 C332 296 318 290 312 278 Z" fill="url(#ab-g2)" opacity="0.8"/>
                  <path d="M252 262 L330 192 C340 182 356 182 366 192 L414 252 C422 264 418 280 406 286 L322 330 C308 336 292 328 284 314 Z" fill="url(#ab-g1)"/>
                  <path d="M292 258 L362 200" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" opacity="0.85"/>
                  <path d="M304 278 L368 224" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.6"/>
                </svg>
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-extrabold" style={{ color: "var(--text)" }}>{APP_NAME}</div>
                <div className="text-[11.5px]" style={{ color: "var(--muted)" }}>نظام إدارة المكتبة والمطبعة</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="mono text-[11px] px-1.5 py-0.5 rounded-[2px]" style={{ background: "rgba(59,130,246,.14)", color: "#93C5FD", border: "1px solid rgba(59,130,246,.35)" }}>
                    v{desktopVersion || APP_VERSION}
                  </span>
                  {isDesktop ? (
                    <span className="stamp" style={{ color: "var(--green)" }}>DESKTOP</span>
                  ) : (
                    <span className="stamp">WEB</span>
                  )}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-[3px]" style={{ background: "var(--card-2)", border: "1px solid var(--line)" }}>
              <div className="flex items-center gap-2 mb-2">
                <Sparkles size={14} style={{ color: "var(--accent)" }} />
                <span className="text-[12.5px] font-extrabold">التحديثات</span>
                <span className="ms-auto stamp">GITHUB RELEASES</span>
              </div>

              {update.status === "idle" ? (
                <p className="text-[11.5px]" style={{ color: "var(--muted)" }}>
                  اضغط &quot;التحقق من التحديثات&quot; لمعرفة ما إذا كان هناك إصدار أحدث متاح.
                </p>
              ) : null}

              {update.status === "checking" ? (
                <div className="flex items-center gap-2 text-[12.5px]" style={{ color: "#93C5FD" }}>
                  <Loader2 size={14} className="animate-spin" />
                  جارٍ التحقق من التحديثات...
                </div>
              ) : null}

              {update.status === "upToDate" ? (
                <div className="flex items-center gap-2 text-[12.5px]" style={{ color: "var(--green)" }}>
                  <CheckCircle2 size={14} />
                  أنت تستخدم أحدث إصدار (v{update.latestVersion}).
                </div>
              ) : null}

              {update.status === "error" ? (
                <div className="flex items-start gap-2 text-[12.5px]" style={{ color: "#FCA5A5" }}>
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>تعذّر التحقق من التحديثات. {update.message}</span>
                </div>
              ) : null}

              {update.status === "available" ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-[12.5px]" style={{ color: "var(--green)" }}>
                    <Sparkles size={14} />
                    <span className="font-bold">يتوفر تحديث جديد: v{update.latestVersion}</span>
                  </div>
                  {update.releaseName ? (
                    <div className="text-[11.5px] font-bold" style={{ color: "var(--text)" }}>{update.releaseName}</div>
                  ) : null}
                  {update.body ? (
                    <div className="text-[11px] whitespace-pre-wrap leading-relaxed max-h-28 overflow-auto p-2 rounded-[3px]" style={{ background: "rgba(0,0,0,.18)", color: "var(--muted)", border: "1px solid var(--line)" }}>
                      {update.body.slice(0, 800)}
                    </div>
                  ) : null}
                  <div className="flex items-center gap-2 flex-wrap">
                    {update.downloadUrl ? (
                      <a className="btn btn-accent btn-sm" href={update.downloadUrl} target="_blank" rel="noreferrer">
                        <Download size={13} /> تنزيل التحديث
                      </a>
                    ) : null}
                    <a className="btn btn-ghost btn-sm" href={update.htmlUrl} target="_blank" rel="noreferrer">
                      <ExternalLink size={13} /> صفحة الإصدار
                    </a>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button className="btn btn-primary" onClick={checkForUpdates} disabled={update.status === "checking"}>
                {update.status === "checking" ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                {update.status === "checking" ? "جارٍ التحقق..." : "التحقق من التحديثات"}
              </button>
              <a className="btn" href={RELEASES_URL} target="_blank" rel="noreferrer">
                <ExternalLink size={14} /> صفحة الإصدارات
              </a>
            </div>

            {isDesktop ? (
              <label className="flex items-center gap-2.5 text-[12.5px] cursor-pointer select-none p-2.5 rounded-[3px]" style={{ background: "rgba(255,255,255,.03)", border: "1px solid var(--line)" }}>
                <input
                  type="checkbox"
                  checked={!!runAtStartup}
                  onChange={(e) => {
                    const bridge = desktopRef.current || (window as any).algDesktop;
                    bridge?.setRunAtStartup?.(e.target.checked);
                    setRunAtStartup(e.target.checked);
                  }}
                  style={{ width: 16, height: 16, accentColor: "var(--primary)" }}
                />
                <span>تشغيل ALG - BOOKS تلقائياً مع بدء تشغيل Windows</span>
              </label>
            ) : null}

            <p className="text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
              <Info size={11} className="inline ms-1" style={{ verticalAlign: "-2px" }} />
              في نسخة سطح المكتب (Windows) يتم فحص التحديثات تلقائياً عند التشغيل، ويمكنك تحميل التحديث وتثبيته بضغطة واحدة.
            </p>
          </div>
        </section>

        <section className="card overflow-hidden">
          <Band idx="١٢" title="النسخ الاحتياطي" sub="BACKUP & RESTORE" />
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
          <Band idx="١٣" title="البنية والأمان" sub="ARCHITECTURE" />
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
