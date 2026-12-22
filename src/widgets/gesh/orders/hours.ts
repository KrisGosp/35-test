// Opening hours in 24-hour format, and what they mean at a given moment.
import type { Text } from "@/widgets/types";
import { day } from "./format";
import type { Order, Supplier } from "./types";

export const WEEKDAYS: { short: Text; long: Text }[] = [
  { short: { bg: "Пон", en: "Mon" }, long: { bg: "Понеделник", en: "Monday" } },
  { short: { bg: "Вт", en: "Tue" }, long: { bg: "Вторник", en: "Tuesday" } },
  { short: { bg: "Ср", en: "Wed" }, long: { bg: "Сряда", en: "Wednesday" } },
  { short: { bg: "Чет", en: "Thu" }, long: { bg: "Четвъртък", en: "Thursday" } },
  { short: { bg: "Пет", en: "Fri" }, long: { bg: "Петък", en: "Friday" } },
  { short: { bg: "Съб", en: "Sat" }, long: { bg: "Събота", en: "Saturday" } },
  { short: { bg: "Нед", en: "Sun" }, long: { bg: "Неделя", en: "Sunday" } },
];

export const DEFAULT_LEAD = 60;

// "15", "930", "1500" and "15:00" become "HH:MM", "24" is midnight. Wrong text is null.
export function parseClock(value: string) {
  const text = value.trim().replace(/[.,\s]/g, ":");
  const digits = text.replace(/\D/g, "");
  if (!digits || digits.length > 4) return null;
  let [hour, minute = 0] = text.includes(":")
    ? text.split(":").map(Number)
    : digits.length < 3
      ? [Number(digits)]
      : [Number(digits.slice(0, -2)), Number(digits.slice(-2))];
  if (hour === 24 && minute === 0) hour = 0;
  if (!(hour <= 23) || !(minute <= 59)) return null;
  minute = Math.trunc(minute);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export function duration(total: number): Text {
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  const text = (h: string, m: string) =>
    [hours ? `${hours} ${h}` : "", rest || !hours ? `${rest} ${m}` : ""].filter(Boolean).join(" ");
  return { bg: text("ч", "мин"), en: text("h", "min") };
}

export function hasHours(supplier: Supplier) {
  return Object.values(supplier.hours ?? {}).some(Boolean);
}

export type ShopStatus = {
  worksToday: boolean;
  from: string;
  to: string; // "" when the closing time is not known
  left: number; // minutes until closing, Infinity without a closing time
  early: boolean; // not open yet
  ordered: boolean;
  skipped: boolean;
  due: boolean; // time to check whether an order is needed
};

export function shopStatus(supplier: Supplier, orders: Order[], now: Date): ShopStatus {
  const at = (date: Date) => supplier.hours?.[String(date.getDay() || 7)] ?? null;
  // Closing at 00:00 or later means the end is on the next day.
  const endsNextDay = (hours: [string, string]) => hours[1] !== "" && minutes(hours[1]) <= minutes(hours[0] || "00:00");

  let minute = now.getHours() * 60 + now.getMinutes();
  let hours = at(now);
  let shift = day(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const late = at(yesterday);
  if (late && endsNextDay(late) && minute < minutes(late[1])) {
    hours = late;
    minute += 24 * 60;
    shift = day(yesterday);
  }

  const today = (value: string | undefined) => value === shift || value === day(now);
  const ordered = orders.some((order) => order.supplier === supplier.key && today(order.made));
  const skipped = today(supplier.skip);
  if (!hours) {
    return { worksToday: false, from: "", to: "", left: 0, early: false, ordered, skipped, due: false };
  }

  const [from, to] = hours;
  const left = to ? minutes(to) + (endsNextDay(hours) ? 24 * 60 : 0) - minute : Infinity;
  const lead = supplier.lead ?? DEFAULT_LEAD;
  return {
    worksToday: true,
    from,
    to,
    left,
    early: from !== "" && minute < minutes(from),
    ordered,
    skipped,
    due: !ordered && !skipped && supplier.remind !== false && left > 0 && left <= lead,
  };
}

export function byTimeLeft(a: { status: ShopStatus }, b: { status: ShopStatus }) {
  return a.status.left === b.status.left ? 0 : a.status.left - b.status.left;
}

export function statusText(supplier: Supplier, status: ShopStatus): Text {
  if (!hasHours(supplier)) return { bg: "Няма въведено работно време", en: "No opening hours yet" };
  if (!status.worksToday) return { bg: "Днес не работи", en: "Closed today" };
  if (status.early) return { bg: `Отваря в ${status.from}`, en: `Opens at ${status.from}` };
  if (!status.to) return { bg: "Работи днес", en: "Open today" };
  if (status.left <= 0) return { bg: `Затвори в ${status.to}`, en: `Closed at ${status.to}` };
  const left = duration(status.left);
  return { bg: `До ${status.to}, още ${left.bg}`, en: `Until ${status.to}, ${left.en} left` };
}
