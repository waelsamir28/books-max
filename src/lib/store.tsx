"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type BasketItem = {
  key: string;
  bookId?: number | null;
  partId?: number | null;
  label: string;
  subject?: string | null;
  teacher?: string | null;
  pages: number;
  sheets: number;
  mode: "bw" | "color";
  duplex: boolean;
  binding: string;
  plastic: number;
  cardboard: number;
  staple: boolean;
  qty: number;
  discountPct: number;
  unitPrice: number;
  lineTotal: number;
};

type Toast = { id: number; text: string; tone: "ok" | "err" | "info" };

type Ctx = {
  data: any | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  action: (body: Record<string, any>) => Promise<any>;
  theme: "dark" | "light";
  toggleTheme: () => void;
  basket: BasketItem[];
  addToBasket: (item: BasketItem) => void;
  updateBasket: (key: string, patch: Partial<BasketItem>) => void;
  removeFromBasket: (key: string) => void;
  clearBasket: () => void;
  basketOpen: boolean;
  setBasketOpen: (v: boolean) => void;
  toasts: Toast[];
  toast: (text: string, tone?: Toast["tone"]) => void;
};

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [basket, setBasket] = useState<BasketItem[]>([]);
  const [basketOpen, setBasketOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/bootstrap", { cache: "no-store" });
      if (!res.ok) throw new Error("تعذّر الاتصال بالقاعدة");
      const json = await res.json();
      setData(json);
      if (json.theme === "light" || json.theme === "dark") {
        setTheme(json.theme);
        document.documentElement.setAttribute("data-theme", json.theme);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem("alg-theme") as "dark" | "light" | null;
    if (stored) {
      setTheme(stored);
      document.documentElement.setAttribute("data-theme", stored);
    }
    load();
  }, [load]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("alg-theme", next);
      document.documentElement.setAttribute("data-theme", next);
      fetch("/api/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "saveSettings", settings: { theme: next } }),
      }).catch(() => {});
      return next;
    });
  }, []);

  const action = useCallback(async (body: Record<string, any>) => {
    const res = await fetch("/api/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "فشل التنفيذ");
    return json;
  }, []);

  const addToBasket = useCallback((item: BasketItem) => {
    setBasket((b) => {
      const idx = b.findIndex((x) => x.key === item.key);
      if (idx >= 0) {
        const copy = [...b];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + item.qty };
        return copy;
      }
      return [...b, item];
    });
    setBasketOpen(true);
  }, []);

  const updateBasket = useCallback((key: string, patch: Partial<BasketItem>) => {
    setBasket((b) => b.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  }, []);

  const removeFromBasket = useCallback((key: string) => setBasket((b) => b.filter((x) => x.key !== key)), []);
  const clearBasket = useCallback(() => setBasket([]), []);

  const value = useMemo(
    () => ({
      data,
      loading,
      error,
      refresh: load,
      action,
      theme,
      toggleTheme,
      basket,
      addToBasket,
      updateBasket,
      removeFromBasket,
      clearBasket,
      basketOpen,
      setBasketOpen,
      toasts,
      toast,
    }),
    [data, loading, error, load, action, theme, toggleTheme, basket, addToBasket, updateBasket, removeFromBasket, clearBasket, basketOpen, toasts, toast],
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

/* ── formatting helpers ───────────────────────────────────── */

export const egp = (n: number) =>
  new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Math.round(n * 100) / 100);

export const num0 = (n: number) => new Intl.NumberFormat("en-US").format(Math.round(n));

export const dateAr = (d: string | Date | null | undefined) => {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("ar-EG-u-nu-latn", { year: "numeric", month: "short", day: "numeric" });
};

export const timeAr = (d: string | Date | null | undefined) => {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleTimeString("ar-EG-u-nu-latn", { hour: "2-digit", minute: "2-digit" });
};

export const relTime = (d: string | Date | null | undefined) => {
  if (!d) return "—";
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "الآن";
  if (m < 60) return `منذ ${m} د`;
  const h = Math.floor(m / 60);
  if (h < 24) return `منذ ${h} س`;
  const days = Math.floor(h / 24);
  if (days < 30) return `منذ ${days} ي`;
  return dateAr(d);
};
