/**
 * ALG-BOOKS — Smart Pricing Engine
 * Independent of UI and storage. All prices in EGP.
 */

export type PrintMode = "bw" | "color";

export type BindingRule = {
  key: string;
  label: string;
  maxSheets: number;
  price: number;
};

export type PricingConfig = {
  /** price per printed page */
  rates: {
    bwSingle: number;
    bwDuplex: number;
    colorSingle: number;
    colorDuplex: number;
  };
  /** cost of one physical sheet of paper (material cost) */
  paper: { a470: number; a480: number };
  binding: BindingRule[];
  covers: { plastic: number; cardboard: number; staple: number };
  discounts: { teacherDefault: number; bulkQty: number; bulkPct: number };
  rounding: { mode: "none" | "one" | "five" | "custom"; step: number };
  margin: { defaultPct: number };
};

export const DEFAULT_PRICING: PricingConfig = {
  rates: { bwSingle: 0.5, bwDuplex: 0.35, colorSingle: 2.5, colorDuplex: 1.75 },
  paper: { a470: 0.45, a480: 0.55 },
  binding: [
    { key: "small", label: "تجليد صغير", maxSheets: 40, price: 12 },
    { key: "medium", label: "تجليد وسط", maxSheets: 80, price: 18 },
    { key: "large", label: "تجليد كبير", maxSheets: 9999, price: 28 },
  ],
  covers: { plastic: 6, cardboard: 14, staple: 4 },
  discounts: { teacherDefault: 0, bulkQty: 10, bulkPct: 5 },
  rounding: { mode: "five", step: 5 },
  margin: { defaultPct: 25 },
};

export type PriceInput = {
  pages: number;
  mode: PrintMode;
  duplex: boolean;
  bindingKey?: string | null;
  plastic?: number;
  cardboard?: number;
  staple?: boolean;
  qty?: number;
  discountPct?: number;
  fixedPrice?: number | null;
  config?: PricingConfig;
};

export type PriceBreakdown = {
  sheets: number;
  rate: number;
  printCost: number;
  bindingKey: string;
  bindingLabel: string;
  bindingCost: number;
  coverCost: number;
  stapleCost: number;
  subtotal: number;
  discountPct: number;
  discountAmount: number;
  unitPrice: number;
  qty: number;
  total: number;
  roundedTotal: number;
  roundingDelta: number;
  materialCost: number;
  suggestedBinding: string;
};

/** Physical paper sheets — never the same as the PDF page count. */
export function computeSheets(pages: number, duplex: boolean): number {
  const p = Math.max(0, Math.floor(pages || 0));
  if (p === 0) return 0;
  return duplex ? Math.ceil(p / 2) : p;
}

export function suggestBinding(sheets: number, config: PricingConfig = DEFAULT_PRICING): BindingRule {
  const sorted = [...config.binding].sort((a, b) => a.maxSheets - b.maxSheets);
  return sorted.find((b) => sheets <= b.maxSheets) ?? sorted[sorted.length - 1];
}

export function pageRate(mode: PrintMode, duplex: boolean, config: PricingConfig = DEFAULT_PRICING): number {
  if (mode === "color") return duplex ? config.rates.colorDuplex : config.rates.colorSingle;
  return duplex ? config.rates.bwDuplex : config.rates.bwSingle;
}

export function roundTo(value: number, config: PricingConfig = DEFAULT_PRICING): number {
  const { mode, step } = config.rounding;
  if (mode === "none") return Math.round(value * 100) / 100;
  if (mode === "one") return Math.round(value);
  if (mode === "five") return Math.round(value / 5) * 5;
  const s = Math.max(0.01, step || 1);
  return Math.round(value / s) * s;
}

export function calcPrice(input: PriceInput): PriceBreakdown {
  const config = input.config ?? DEFAULT_PRICING;
  const qty = Math.max(1, Math.floor(input.qty ?? 1));
  const pages = Math.max(0, Math.floor(input.pages || 0));
  const sheets = computeSheets(pages, input.duplex);
  const rate = pageRate(input.mode, input.duplex, config);

  const printCost = round2(pages * rate);
  const rule = input.bindingKey
    ? config.binding.find((b) => b.key === input.bindingKey) ?? suggestBinding(sheets, config)
    : suggestBinding(sheets, config);
  const bindingCost = sheets > 0 ? rule.price : 0;
  const plastic = Math.max(0, input.plastic ?? 0);
  const cardboard = Math.max(0, input.cardboard ?? 0);
  const coverCost = plastic * config.covers.plastic + cardboard * config.covers.cardboard;
  const stapleCost = input.staple ? config.covers.staple : 0;

  const unitSubtotal = printCost + bindingCost + coverCost + stapleCost;
  const subtotal = round2(unitSubtotal * qty);

  let discountPct = Math.max(0, Math.min(100, input.discountPct ?? 0));
  if (!input.discountPct && qty >= config.discounts.bulkQty) discountPct = config.discounts.bulkPct;
  const discountAmount = round2((subtotal * discountPct) / 100);
  const afterDiscount = subtotal - discountAmount;

  const rawUnit = input.fixedPrice != null && input.fixedPrice > 0 ? input.fixedPrice * qty : afterDiscount;
  const roundedTotal = roundTo(rawUnit, config);
  const total = input.fixedPrice != null && input.fixedPrice > 0 ? input.fixedPrice * qty : roundedTotal;

  const materialCost = round2(sheets * qty * config.paper.a480);
  const suggested = suggestBinding(sheets, config);

  return {
    sheets,
    rate,
    printCost: round2(printCost * qty),
    bindingKey: rule.key,
    bindingLabel: rule.label,
    bindingCost: bindingCost * qty,
    coverCost: coverCost * qty,
    stapleCost: stapleCost * qty,
    subtotal,
    discountPct,
    discountAmount,
    unitPrice: round2(afterDiscount / qty),
    qty,
    total: round2(total),
    roundedTotal: round2(roundedTotal),
    roundingDelta: round2(roundedTotal - rawUnit),
    materialCost,
    suggestedBinding: suggested.label,
  };
}

/** Gross profit = revenue − material cost (paper) − recorded binding/cover cost proxy. */
export function profitOf(total: number, material: number): number {
  return round2(total - material);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export const BINDING_LABELS: Record<string, string> = {
  small: "صغير",
  medium: "وسط",
  large: "كبير",
  none: "بدون",
};

export const MODE_LABELS: Record<PrintMode, string> = { bw: "أبيض وأسود", color: "ملوّن" };

export const ORDER_STATUS: { key: string; label: string; tone: string }[] = [
  { key: "new", label: "جديد", tone: "slate" },
  { key: "preparing", label: "قيد التجهيز", tone: "blue" },
  { key: "ready", label: "جاهز للطباعة", tone: "amber" },
  { key: "printing", label: "قيد الطباعة", tone: "amber" },
  { key: "completed", label: "مكتمل", tone: "green" },
  { key: "delivered", label: "تم التسليم", tone: "green" },
  { key: "cancelled", label: "ملغي", tone: "red" },
];

export const PRINT_STATUS: { key: string; label: string; tone: string }[] = [
  { key: "prepared", label: "محضّر", tone: "slate" },
  { key: "opened", label: "فُتح في Foxit", tone: "blue" },
  { key: "confirmed", label: "تأكيد الطباعة", tone: "amber" },
  { key: "completed", label: "مكتمل", tone: "green" },
  { key: "cancelled", label: "ملغي", tone: "red" },
];
