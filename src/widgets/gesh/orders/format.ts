// Small helpers for numbers, dates and names. No React here.
import type { Lang } from "@/lib/lang";
import type { Text } from "@/widgets/types";
import type { ProductId } from "./types";

// Units are saved in Bulgarian and translated only on screen.
const UNIT_NAMES: Record<string, string> = {
  кг: "kg",
  г: "g",
  л: "l",
  мл: "ml",
  бр: "pcs",
  оп: "pack",
  каса: "case",
  стек: "tray",
  връзка: "bunch",
};
export const UNITS = Object.keys(UNIT_NAMES);

export function unitName(unit: string, lang: Lang) {
  return lang === "en" ? (UNIT_NAMES[unit] ?? unit) : unit;
}

// "kg", "кг.", "броя" and similar become one of UNITS.
export function parseUnit(value: string) {
  const text = normalize(value);
  if (UNITS.includes(text)) return text;
  const aliases: Record<string, string> = {
    килограм: "кг", килограма: "кг", литър: "л", литра: "л", lt: "л", гр: "г",
    брой: "бр", броя: "бр", pc: "бр", пакет: "оп", опаковка: "оп", кашон: "каса", каш: "каса", щайга: "каса",
  };
  return aliases[text] ?? UNITS.find((unit) => UNIT_NAMES[unit] === text);
}

// "1,5" and "1.5" are both 1.5. Empty or wrong text is null.
export function parseNumber(value: string) {
  const text = value.replace(/\s/g, "").replace(",", ".");
  const number = Number(text);
  return text && Number.isFinite(number) && number >= 0 ? number : null;
}

export function inputNumber(value: number | null | undefined) {
  return value == null ? "" : String(value).replace(".", ",");
}

export function round(value: number, digits = 2) {
  return Math.round((value + Number.EPSILON) * 10 ** digits) / 10 ** digits;
}

function format(value: number, min: number, max: number) {
  return new Intl.NumberFormat("bg-BG", {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
    useGrouping: Math.abs(value) >= 1000 ? "always" : false,
  }).format(value);
}
export const quantity = (value: number) => format(value, 0, 3);
export const money = (value: number) => `${format(value, 2, 2)} €`;
export const unitPrice = (value: number) => `${format(value, 2, 3)} €`;
export const wholeMoney = (value: number) => `${format(value, 0, 0)} €`;
export const percent = (value: number) => `${format(Math.abs(value) * 100, 0, 1)}%`;

const pad = (value: number) => String(value).padStart(2, "0");

// The local day as "2026-12-22". toISOString would give the UTC day.
export function day(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return day(next);
}

export function shortDate(value: string) {
  return /^\d{4}-\d\d-\d\d$/.test(value) ? `${value.slice(8)}.${value.slice(5, 7)}.` : "";
}

export function normalize(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function newKey() {
  return Math.random().toString(36).slice(2, 10).padEnd(8, "0");
}
export const newProductId = (): ProductId => `p:${newKey()}`;

export function countText(count: number, one: Text, many: Text): Text {
  const word = count === 1 ? one : many;
  return { bg: `${count} ${word.bg}`, en: `${count} ${word.en}` };
}
export const productCount = (count: number) =>
  countText(count, { bg: "продукт", en: "product" }, { bg: "продукта", en: "products" });

// "домати 6 кг" becomes a name, a quantity and a unit.
export function parseEntry(value: string) {
  const match = value.trim().match(/^(.*?)[\s\-–]*(\d+(?:[.,]\d+)?)\s*(\p{L}+)?\.?$/u);
  if (!match || !match[1].trim()) return { name: value.trim(), qty: null, unit: undefined };
  return { name: match[1].trim(), qty: parseNumber(match[2]), unit: match[3] ? parseUnit(match[3]) : undefined };
}
