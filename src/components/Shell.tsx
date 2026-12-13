"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  BookOpen,
  FileStack,
  ShoppingCart,
  Printer,
  Boxes,
  BarChart3,
  Settings as Cog,
  Minus,
  Square,
  X,
  PanelRightClose,
  PanelRightOpen,
  Moon,
  Sun,
  Trash2,
  MinusCircle,
  PlusCircle,
  ExternalLink,
  Phone,
  ChevronLeft,
} from "lucide-react";
import { useApp, egp, type BasketItem } from "@/lib/store";
import { Toasts, Badge } from "@/components/ui";
import { APP_VERSION } from "@/lib/version";

const NAV = [
  { href: "/", label: "لوحة التحكم", latin: "DASHBOARD", icon: LayoutDashboard },
  { href: "/books", label: "إدارة الكتب", latin: "LIBRARY", icon: BookOpen },
  { href: "/pdf", label: "استوديو PDF", latin: "PDF STUDIO", icon: FileStack },
  { href: "/orders", label: "الطلبات والمبيعات", latin: "ORDERS", icon: ShoppingCart },
  { href: "/printing", label: "مركز الطباعة", latin: "PRINT DESK", icon: Printer },
  { href: "/inventory", label: "المخزون والمواد", latin: "INVENTORY", icon: Boxes },
  { href: "/reports", label: "التقارير", latin: "REPORTS", icon: BarChart3 },
  { href: "/settings", label: "الإعدادات والنسخ", latin: "SETTINGS", icon: Cog },
];

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme, data, basket, basketOpen, setBasketOpen, toasts } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [locked, setLocked] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  // Global shortcuts — Ctrl+O import, Ctrl+F search, Ctrl+P printing, Esc handled by modals
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "o") {
        e.preventDefault();
        router.push("/pdf?import=1");
      } else if (mod && e.key.toLowerCase() === "p") {
        e.preventDefault();
        router.push("/printing");
      } else if (mod && e.key.toLowerCase() === "f") {
        e.preventDefault();
        const el = document.querySelector<HTMLInputElement>("[data-global-search]");
        if (el) {
          el.focus();
          el.select();
        } else {
          router.push("/books");
        }
      } else if (e.key === "Escape") {
        setConfirmClose(false);
        if (basketOpen) setBasketOpen(false);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [router, basketOpen, setBasketOpen]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };

  const basketCount = basket.reduce((a, i) => a + i.qty, 0);

  return (
    <div className="h-screen flex flex-col" style={{ background: "var(--bg)" }}>
      {/* ── custom title bar ─────────────────────────────── */}
      <header
        className="flex items-center gap-3 px-3 h-[34px] shrink-0 select-none"
        style={{ background: "var(--sidebar)", borderBlockEnd: "1px solid rgba(255,255,255,.08)" }}
      >
        <Logo size={18} />
        <span className="text-[12px] font-extrabold tracking-wide" style={{ color: "#fff" }}>
          ALG-BOOKS
        </span>
        <span className="stamp" style={{ color: "rgba(203,213,225,.75)" }}>
          — {data?.library?.name ?? "نظام إدارة المكتبة والمطبعة"}
        </span>
        <div className="ms-auto flex items-center">
          <button className="titlebtn" onClick={() => setCollapsed((c) => !c)} title="تصغير الشريط الجانبي">
            <Minus size={13} />
          </button>
          <button className="titlebtn" onClick={toggleFullscreen} title="تكبير / استعادة">
            <Square size={11} />
          </button>
          <button className="titlebtn" onClick={() => setConfirmClose(true)} title="إغلاق" style={{ color: "#fff" }}>
            <X size={13} />
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {/* ── sidebar (right in RTL) ─────────────────────── */}
        <nav
          className="shrink-0 flex flex-col transition-[width] duration-200"
          style={{
            width: collapsed ? 62 : 236,
            background: "var(--sidebar)",
            borderInlineEnd: "1px solid rgba(255,255,255,.07)",
          }}
        >
          <div className="px-3 py-3" style={{ borderBottom: "1px solid rgba(255,255,255,.08)" }}>
            {!collapsed ? (
              <div className="flex items-center gap-2">
                <span className="stamp" style={{ color: "#93c5fd" }}>MENU</span>
                <button className="ms-auto titlebtn" onClick={() => setCollapsed(true)} title="طيّ الشريط">
                  <PanelRightClose size={13} />
                </button>
              </div>
            ) : (
              <button className="titlebtn mx-auto" onClick={() => setCollapsed(false)} title="توسيع الشريط">
                <PanelRightOpen size={13} />
              </button>
            )}
          </div>

          <div className="flex-1 scroll py-2">
            {NAV.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className="relative flex items-center gap-3 px-3 py-2.5 mx-2 rounded-[3px] transition-colors"
                  style={{
                    background: active ? "rgba(59,130,246,.22)" : "transparent",
                    color: active ? "#fff" : "rgba(203,213,225,.82)",
                  }}
                >
                  {active ? (
                    <motion.span
                      layoutId="nav-rail"
                      className="absolute inset-y-1 -start-2 w-[3px] rounded"
                      style={{ background: "var(--accent)" }}
                      transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                    />
                  ) : null}
                  <Icon size={17} style={{ color: active ? "var(--accent)" : undefined }} className="shrink-0" />
                  {!collapsed ? (
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-bold truncate">{item.label}</span>
                      <span className="block stamp" style={{ color: "rgba(148,163,184,.8)" }}>{item.latin}</span>
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>

          <div className="p-2" style={{ borderTop: "1px solid rgba(255,255,255,.08)" }}>
            <button
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[3px] text-[13px] font-bold transition-colors"
              style={{ color: "rgba(203,213,225,.85)", background: "rgba(255,255,255,.04)" }}
              onClick={toggleTheme}
              title="تبديل المظهر"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              {!collapsed && <span>{theme === "dark" ? "المظهر الفاتح" : "المظهر الداكن"}</span>}
            </button>
            {!collapsed ? (
              <div className="mt-2 px-2 pb-1">
                <div className="stamp" style={{ color: "rgba(148,163,184,.7)" }}>SUPPORT</div>
                <a
                  href={`tel:${data?.library?.phone ?? "01222355769"}`}
                  className="mono text-[12px] font-semibold flex items-center gap-1.5 mt-1 hover:underline"
                  style={{ color: "var(--accent)" }}
                >
                  <Phone size={12} /> {data?.library?.phone ?? "01222355769"}
                </a>
                <div className="text-[11px] mt-0.5" style={{ color: "rgba(148,163,184,.75)" }}>
                  {data?.library?.developer ?? "م/ وائل الجمال"}
                </div>
              </div>
            ) : null}
          </div>
        </nav>

        {/* ── content ────────────────────────────────────── */}
        <main className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 min-h-0 scroll">{children}</div>

          {/* ── status bar ───────────────────────────────── */}
          <footer
            className="shrink-0 h-[26px] flex items-center gap-4 px-4 text-[11px]"
            style={{ background: "var(--card)", borderTop: "1px solid var(--line)", color: "var(--muted)" }}
          >
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--green)" }} />
              متصل بقاعدة البيانات
            </span>
            <span className="mono hidden sm:inline">كتب {data?.stats?.totalBooks ?? 0} · أجزاء {data?.stats?.totalParts ?? 0} · طلبات {data?.stats?.pendingOrders ?? 0} معلّقة</span>
            <span className="ms-auto hidden md:flex items-center gap-3">
              <span className="stamp">CTRL+O استيراد · CTRL+F بحث · CTRL+P طباعة</span>
              <span className="mono">v{APP_VERSION}</span>
            </span>
          </footer>
        </main>
      </div>

      {/* ── basket rail (left edge) ───────────────────────── */}
      <AnimatePresence>
        {basketOpen ? (
          <>
            <motion.div
              className="fixed inset-0 z-40"
              style={{ background: "rgba(2,6,23,.6)" }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setBasketOpen(false)}
            />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-[min(430px,94vw)] flex flex-col"
              style={{ background: "var(--card)", borderInlineStart: "1px solid var(--line)", boxShadow: "var(--shadow)" }}
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <BasketPanel onClose={() => setBasketOpen(false)} />
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      {/* floating basket button */}
      {!basketOpen ? (
        <button
          onClick={() => setBasketOpen(true)}
          className="fixed left-3 bottom-9 z-30 flex items-center gap-2 px-3.5 py-2.5 rounded-[3px] font-extrabold text-[13px] text-white"
          style={{ background: "var(--primary-strong)", boxShadow: "var(--shadow)" }}
        >
          <ShoppingCart size={16} />
          الكتيّب
          <span className="mono px-1.5 rounded-[2px] text-[12px]" style={{ background: "var(--accent)", color: "#111827" }}>
            {basketCount}
          </span>
        </button>
      ) : null}

      {/* ── close confirmation ───────────────────────────── */}
      <AnimatePresence>
        {confirmClose ? (
          <motion.div
            className="fixed inset-0 z-[70] flex items-center justify-center p-6"
            style={{ background: "rgba(2,6,23,.8)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="card p-6 max-w-sm text-center" style={{ boxShadow: "var(--shadow)" }}>
              <Logo size={44} />
              <h3 className="mt-3 text-[16px] font-extrabold">إغلاق ALG-BOOKS؟</h3>
              <p className="text-[12.5px] mt-1" style={{ color: "var(--muted)" }}>
                سيتم إغلاق واجهة التطبيق. بياناتك محفوظة في قاعدة البيانات ويمكنك إعادة الفتح في أي وقت.
              </p>
              <div className="mt-4 flex gap-2 justify-center">
                <button className="btn" onClick={() => setConfirmClose(false)}>
                  إلغاء
                </button>
                <button className="btn btn-primary" onClick={() => setLocked(true)}>
                  إغلاق التطبيق
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {locked ? (
          <motion.div
            className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-4"
            style={{ background: "var(--sidebar)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Logo size={72} />
            <div className="stamp" style={{ color: "#93c5fd" }}>ALG-BOOKS · CLOSED</div>
            <p className="text-[13px]" style={{ color: "#cbd5e1" }}>
              تم إغلاق التطبيق — {data?.library?.name ?? ""}
            </p>
            <button className="btn btn-accent" onClick={() => setLocked(false)}>
              إعادة فتح التطبيق
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <Toasts />

      <style>{`
        .titlebtn {
          display:inline-flex; align-items:center; justify-content:center;
          width:30px; height:26px; color: rgba(203,213,225,.85);
          background: transparent; border:0; cursor:pointer; border-radius:3px;
          transition: background .15s ease, color .15s ease;
        }
        .titlebtn:hover { background: rgba(255,255,255,.12); color:#fff; }
      `}</style>
    </div>
  );
}

/* ── brand mark: open book + rising digital pages ──────────── */
export function Logo({ size = 28 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" fill="none" aria-label="ALG BOOKS" role="img">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1A2540" />
          <stop offset="100%" stopColor="#0B1120" />
        </linearGradient>
        <linearGradient id={`${id}-g1`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id={`${id}-g2`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id={`${id}-g3`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>
        <linearGradient id={`${id}-pageL`} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id={`${id}-pageR`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B4F6B" />
          <stop offset="100%" stopColor="#24324A" />
        </linearGradient>
        <filter id={`${id}-glow`} x="-15%" y="-15%" width="140%" height="150%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`${id}-shadow`} x="-5%" y="-5%" width="115%" height="130%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000" floodOpacity="0.35" />
        </filter>
      </defs>

      <rect x="24" y="24" width="464" height="464" rx="108" fill={`url(#${id}-bg)`} />
      <rect x="24" y="24" width="464" height="464" rx="108" fill="none" stroke="#334155" strokeWidth="2.5" />
      <ellipse cx="290" cy="210" rx="140" ry="120" fill="#6366F1" opacity="0.10" />
      <ellipse cx="240" cy="280" rx="120" ry="100" fill="#38BDF8" opacity="0.07" />

      <g filter={`url(#${id}-shadow)`}>
        <path d="M256 356 L256 228 C228 214 182 206 132 214 C122 216 114 224 114 234 L114 348 C114 358 122 366 132 364 C182 356 228 364 256 378 Z" fill={`url(#${id}-pageL)`} stroke="#475569" strokeWidth="2" />
        <path d="M256 356 L256 228 C284 214 330 206 380 214 C390 216 398 224 398 234 L398 348 C398 358 390 366 380 364 C330 356 284 364 256 378 Z" fill={`url(#${id}-pageR)`} stroke="#5B6F8A" strokeWidth="2" />
        <path d="M256 228 L256 378" stroke="#64748B" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M256 228 C250 232 246 240 256 244 C266 240 262 232 256 228" fill="#64748B" opacity="0.5" />
      </g>
      <g stroke="#64748B" strokeWidth="2" strokeLinecap="round" opacity="0.45">
        <line x1="148" y1="262" x2="232" y2="252" />
        <line x1="148" y1="286" x2="232" y2="278" />
        <line x1="148" y1="310" x2="232" y2="304" />
        <line x1="148" y1="334" x2="210" y2="330" />
      </g>
      <g stroke="#7C8DA5" strokeWidth="2" strokeLinecap="round" opacity="0.35">
        <line x1="280" y1="252" x2="364" y2="262" />
        <line x1="280" y1="278" x2="364" y2="286" />
        <line x1="280" y1="304" x2="364" y2="310" />
        <line x1="280" y1="330" x2="342" y2="334" />
      </g>

      <g filter={`url(#${id}-glow)`} opacity="0.55">
        <path d="M318 188 L382 142 C390 136 402 138 408 146 L438 196 C444 206 440 218 430 222 L362 252 C350 256 338 250 334 238 Z" fill={`url(#${id}-g3)`} />
        <path d="M346 196 L398 160" stroke="#E0E7FF" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
        <path d="M356 212 L400 180" stroke="#E0E7FF" strokeWidth="1.5" strokeLinecap="round" opacity="0.4" />
      </g>
      <g filter={`url(#${id}-glow)`} opacity="0.8">
        <path d="M286 228 L356 168 C364 160 378 160 386 168 L426 224 C432 234 428 248 418 254 L344 292 C332 296 318 290 312 278 Z" fill={`url(#${id}-g2)`} />
        <path d="M320 230 L378 182" stroke="#E0F2FE" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
        <path d="M332 248 L384 204" stroke="#E0F2FE" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
        <path d="M344 266 L392 228" stroke="#E0F2FE" strokeWidth="1.5" strokeLinecap="round" opacity="0.3" />
      </g>
      <g filter={`url(#${id}-glow)`}>
        <path d="M252 262 L330 192 C340 182 356 182 366 192 L414 252 C422 264 418 280 406 286 L322 330 C308 336 292 328 284 314 Z" fill={`url(#${id}-g1)`} />
        <path d="M292 258 L362 200" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" opacity="0.85" />
        <path d="M304 278 L368 224" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.6" />
        <path d="M316 298 L374 248" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      </g>

      <g fill="#7DD3FC">
        <circle cx="430" cy="148" r="6" />
        <circle cx="452" cy="186" r="3.5" fill="#A5B4FC" />
        <circle cx="404" cy="126" r="3" fill="#38BDF8" />
        <line x1="404" y1="126" x2="430" y2="148" stroke="#7DD3FC" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="430" y1="148" x2="452" y2="186" stroke="#A5B4FC" strokeWidth="1.5" strokeLinecap="round" />
      </g>
      <g transform="translate(118,150)" fill="#38BDF8" opacity="0.9">
        <rect x="-2" y="-10" width="4" height="20" rx="2" />
        <rect x="-10" y="-2" width="20" height="4" rx="2" />
      </g>
      <g transform="translate(456,300)" fill="#818CF8" opacity="0.6">
        <rect x="-1.5" y="-7" width="3" height="14" rx="1.5" />
        <rect x="-7" y="-1.5" width="14" height="3" rx="1.5" />
      </g>
      <rect x="176" y="418" width="160" height="5" rx="2.5" fill={`url(#${id}-g2)`} opacity="0.95" />
    </svg>
  );
}

/* ── basket panel ───────────────────────────────────────────── */
function BasketPanel({ onClose }: { onClose: () => void }) {
  const { basket, updateBasket, removeFromBasket, clearBasket, action, refresh, toast, data } = useApp();
  const [student, setStudent] = useState("");
  const [discountPct, setDiscountPct] = useState(0);
  const [status, setStatus] = useState("new");
  const [saving, setSaving] = useState(false);

  const subtotal = basket.reduce((a, i) => a + i.lineTotal, 0);
  const discount = Math.round((subtotal * discountPct) / 100);
  const total = subtotal - discount;
  const sheets = basket.reduce((a, i) => a + i.sheets * i.qty, 0);

  const save = async (finalStatus: string) => {
    if (!basket.length) return toast("الكيتيب فارغ", "err");
    setSaving(true);
    try {
      const order = await action({
        action: "createOrder",
        studentName: student || null,
        discountPct,
        status: finalStatus,
        items: basket.map((i) => ({
          bookId: i.bookId,
          partId: i.partId,
          label: i.label,
          subject: i.subject,
          teacher: i.teacher,
          qty: i.qty,
          sheets: i.sheets,
          mode: i.mode,
          binding: i.binding,
          unitPrice: i.unitPrice,
          lineTotal: i.lineTotal,
        })),
      });
      await refresh();
      toast(`تم حفظ الطلب ${order.orderNo}`, "ok");
      clearBasket();
      setStudent("");
      setDiscountPct(0);
      setStatus("new");
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "فشل الحفظ", "err");
    } finally {
      setSaving(false);
    }
  };

  const openInFoxit = () => {
    const files = basket.map((i) => i.partId).filter(Boolean);
    if (!files.length) {
      toast("لا توجد ملفات PDF مرفقة بهذه البنود — استورد الملف أولاً من استوديو PDF", "info");
      return;
    }
    toast("سيتم فتح الملفات في Foxit Reader — سجّل تأكيد الطباعة يدوياً بعد الطباعة", "info");
  };

  return (
    <>
      <div className="flex items-center gap-3 px-4 py-3.5" style={{ borderBottom: "1px solid var(--line)", background: "var(--card-2)" }}>
        <div>
          <div className="stamp">JOB TICKET · كتيّب الطالب</div>
          <h3 className="text-[15px] font-extrabold mt-0.5">طلبية الطباعة</h3>
        </div>
        <button className="btn btn-ghost ms-auto" onClick={onClose} aria-label="إغلاق الكتيّب">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 scroll px-4 py-3">
        {!basket.length ? (
          <div className="text-center py-14">
            <div className="perf h-8 mx-8 mb-5" />
            <p className="text-[14px] font-extrabold">الكيتيب فارغ</p>
            <p className="text-[12.5px] mt-1" style={{ color: "var(--muted)" }}>
              أضف أجزاء الكتب من صفحة الكتب أو استوديو PDF لتبدأ الطلبية.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {basket.map((item) => (
              <div key={item.key} className="ticket p-3" style={{ paddingInlineStart: 14 }}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-extrabold leading-snug">{item.label}</p>
                    <p className="text-[11.5px] mt-0.5" style={{ color: "var(--muted)" }}>
                      {item.subject ?? ""} {item.teacher ? `· ${item.teacher}` : ""}
                    </p>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => removeFromBasket(item.key)} title="إزالة">
                    <Trash2 size={13} />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <Badge tone="blue">{item.mode === "bw" ? "أبيض وأسود" : "ملوّن"}</Badge>
                  <Badge>{item.duplex ? "وجهان" : "وجه واحد"}</Badge>
                  <Badge tone="amber">{item.sheets} ورقة</Badge>
                  <Badge>{item.binding === "small" ? "تجليد صغير" : item.binding === "medium" ? "تجليد وسط" : "تجليد كبير"}</Badge>
                </div>

                <div className="flex items-center gap-2 mt-2.5">
                  <div className="flex items-center gap-1" style={{ border: "1px solid var(--line)", borderRadius: 3 }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => updateBasket(item.key, { qty: Math.max(1, item.qty - 1) })} aria-label="إنقاص">
                      <MinusCircle size={13} />
                    </button>
                    <span className="mono text-[13px] w-6 text-center font-bold">{item.qty}</span>
                    <button className="btn btn-ghost btn-sm" onClick={() => updateBasket(item.key, { qty: item.qty + 1 })} aria-label="زيادة">
                      <PlusCircle size={13} />
                    </button>
                  </div>
                  <div className="ms-auto text-end">
                    <div className="mono text-[13.5px] font-extrabold">{egp(item.lineTotal)}</div>
                    <div className="stamp">UNIT {egp(item.unitPrice)} EGP</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="px-4 py-3.5 flex flex-col gap-2.5" style={{ borderTop: "1px solid var(--line)", background: "var(--card-2)" }}>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="lbl">اسم الطالب</label>
            <input className="field" value={student} onChange={(e) => setStudent(e.target.value)} placeholder="اختياري" />
          </div>
          <div>
            <label className="lbl">خصم %</label>
            <input
              className="field mono"
              type="number"
              min={0}
              max={100}
              value={discountPct}
              onChange={(e) => setDiscountPct(Math.max(0, Math.min(100, Number(e.target.value))))}
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-[12.5px]">
          <span style={{ color: "var(--muted)" }}>المجموع الفرعي</span>
          <span className="mono font-bold">{egp(subtotal)} ج.م</span>
        </div>
        <div className="flex items-center justify-between text-[12.5px]">
          <span style={{ color: "var(--muted)" }}>الخصم ({discountPct}%)</span>
          <span className="mono font-bold" style={{ color: "var(--red)" }}>
            − {egp(discount)} ج.م
          </span>
        </div>
        <div className="flex items-center justify-between text-[12.5px]">
          <span style={{ color: "var(--muted)" }}>إجمالي الأوراق</span>
          <span className="mono font-bold">{sheets} ورقة</span>
        </div>
        <div className="flex items-center justify-between pt-2" style={{ borderTop: "1px dashed var(--line-strong)" }}>
          <span className="text-[13px] font-extrabold">الإجمالي المستحق</span>
          <span className="mono text-[20px] font-extrabold" style={{ color: "var(--accent)" }}>
            {egp(total)} <span className="text-[11px]">ج.م</span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button className="btn" onClick={openInFoxit} disabled={!basket.length}>
            <ExternalLink size={14} /> فتح في Foxit
          </button>
          <button className="btn" onClick={() => save("preparing")} disabled={!basket.length || saving}>
            حفظ الطلب
          </button>
          <button className="btn btn-primary col-span-2" onClick={() => save("completed")} disabled={!basket.length || saving}>
            {saving ? "جارٍ الحفظ…" : "تأكيد البيع وخصم المخزون"}
          </button>
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
          تأكيد البيع يخصم الأوراق والأغلفة من المخزون ويُنشئ سجل مبيعات بالتكلفة والربح.
        </p>
        <div className="flex items-center gap-2">
          <span className="stamp">{data?.library?.phone}</span>
          <ChevronLeft size={12} className="ms-auto" style={{ color: "var(--muted)" }} />
          <span className="stamp">ALG-BOOKS</span>
        </div>
      </div>
    </>
  );
}
