"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { useApp, egp } from "@/lib/store";

export function Band({ idx, title, sub, children }: { idx: string; title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="band">
      <span className="idx">{idx}</span>
      <div className="min-w-0">
        <h2>{title}</h2>
        {sub ? <p className="stamp mt-0.5 truncate">{sub}</p> : null}
      </div>
      <div className="ms-auto flex items-center gap-2 flex-wrap">{children}</div>
    </div>
  );
}

/** Animated tabular number — counts up once on mount. */
export function Num({
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
  duration = 750,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  duration?: number;
}) {
  const [shown, setShown] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(value);
      return;
    }
    const start = performance.now();
    const from = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(from + (value - from) * eased);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value, duration]);

  const text =
    decimals > 0
      ? shown.toFixed(decimals)
      : new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(shown));
  return (
    <span className="mono">
      {prefix}
      {text}
      {suffix}
    </span>
  );
}

export function StatTile({
  label,
  latin,
  value,
  prefix = "",
  suffix = "",
  tone = "blue",
  hint,
  decimals = 0,
}: {
  label: string;
  latin: string;
  value: number;
  prefix?: string;
  suffix?: string;
  tone?: "blue" | "amber" | "green" | "red";
  hint?: string;
  decimals?: number;
}) {
  const color =
    tone === "amber" ? "var(--accent)" : tone === "green" ? "var(--green)" : tone === "red" ? "var(--red)" : "var(--primary)";
  return (
    <div className="relative px-5 py-4 min-w-0 flex-1" style={{ borderInlineStart: "1px solid var(--line)" }}>
      <span className="absolute top-0 inset-x-0 h-[2px]" style={{ background: color }} />
      <div className="stamp truncate">{latin}</div>
      <div className="mt-1.5 text-[27px] font-extrabold leading-none truncate" style={{ color }}>
        <Num value={value} prefix={prefix} suffix={suffix} decimals={decimals} />
      </div>
      <div className="mt-1.5 text-[12.5px] font-semibold truncate" title={label}>
        {label}
      </div>
      {hint ? <div className="mt-0.5 text-[11px] truncate" style={{ color: "var(--muted)" }}>{hint}</div> : null}
    </div>
  );
}

export function Badge({ children, tone = "" }: { children: ReactNode; tone?: "blue" | "amber" | "green" | "red" | "" }) {
  return <span className={`badge ${tone ? `badge-${tone}` : ""}`}>{children}</span>;
}

const TONE_MAP: Record<string, string> = {
  blue: "badge-blue",
  amber: "badge-amber",
  green: "badge-green",
  red: "badge-red",
};

export function StatusPill({ tone = "slate", children }: { tone?: string; children: ReactNode }) {
  return <span className={`badge ${TONE_MAP[tone] ?? ""}`}>{children}</span>;
}

export function Modal({
  open,
  onClose,
  title,
  sub,
  width = 720,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  sub?: string;
  width?: number;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-8 overflow-y-auto"
          style={{ background: "rgba(2,6,23,.72)", backdropFilter: "blur(3px)" }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="card w-full my-auto"
            style={{ maxWidth: width, boxShadow: "var(--shadow)" }}
            initial={{ y: 18, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 10, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <div className="flex items-start gap-3 px-5 py-4" style={{ borderBlockEnd: "1px solid var(--line)" }}>
              <div className="min-w-0">
                <div className="stamp">ALG-BOOKS</div>
                <h3 className="text-[16px] font-extrabold mt-0.5">{title}</h3>
                {sub ? <p className="text-[12px] mt-0.5" style={{ color: "var(--muted)" }}>{sub}</p> : null}
              </div>
              <button className="btn btn-ghost ms-auto" onClick={onClose} aria-label="إغلاق">
                <X size={16} />
              </button>
            </div>
            <div className="px-5 py-4">{children}</div>
            {footer ? (
              <div
                className="px-5 py-3 flex items-center gap-2 flex-wrap"
                style={{ borderBlockStart: "1px solid var(--line)", background: "var(--card-2)" }}
              >
                {footer}
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function Field({
  label,
  latin,
  children,
  className = "",
}: {
  label: string;
  latin?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="lbl">
        {label}
        {latin ? <span className="stamp ms-2">{latin}</span> : null}
      </label>
      {children}
    </div>
  );
}

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="relative overflow-hidden" style={{ border: "1px dashed var(--line-strong)", borderRadius: 4 }}>
      <img src="/images/empty-paper.jpg" alt="" className="w-full h-40 object-cover opacity-45" style={{ objectPosition: "50% 65%" }} />
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6" style={{ background: "linear-gradient(180deg, rgba(17,24,39,.55), rgba(17,24,39,.85))" }}>
        <p className="text-[15px] font-extrabold text-white">{title}</p>
        {hint ? <p className="text-[12.5px] mt-1" style={{ color: "#cbd5e1" }}>{hint}</p> : null}
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </div>
  );
}

export function Spinner({ label = "جارٍ التحميل…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16" style={{ color: "var(--muted)" }}>
      <span
        className="inline-block h-4 w-4 rounded-full animate-spin"
        style={{ border: "2px solid var(--line-strong)", borderTopColor: "var(--accent)" }}
      />
      <span className="text-[13px] font-semibold">{label}</span>
    </div>
  );
}

export function Toasts() {
  const { toasts } = useApp();
  const icon = { ok: CheckCircle2, err: AlertTriangle, info: Info };
  return (
    <div className="fixed z-[60] bottom-24 left-4 flex flex-col gap-2 w-[330px] max-w-[calc(100vw-2rem)]">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = icon[t.tone];
          const color = t.tone === "err" ? "var(--red)" : t.tone === "info" ? "var(--primary)" : "var(--green)";
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
              className="card flex items-start gap-2.5 p-3"
              style={{ boxShadow: "var(--shadow)", borderInlineStart: `3px solid ${color}` }}
            >
              <Icon size={15} style={{ color, marginTop: 1 }} />
              <span className="text-[12.5px] leading-relaxed font-semibold">{t.text}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export function Money({ value, big = false }: { value: number; big?: boolean }) {
  return (
    <span className="mono font-bold" style={{ color: "var(--text)", fontSize: big ? 15 : 13 }}>
      {egp(value)}
      <span className="text-[10px] ms-1" style={{ color: "var(--muted)" }}>ج.م</span>
    </span>
  );
}
