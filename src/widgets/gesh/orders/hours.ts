// Opening hours in 24-hour format, and what they mean at a given moment.
import type { Text } from "@/widgets/types";
import { addDays, day, shortDate } from "./format";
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

// "2026-12-24" as a local date. Noon is safe on the days when the clock changes.
const dateOf = (date: string) => new Date(`${date}T12:00:00`);
const shiftDay = (date: string, days: number) => addDays(dateOf(date), days);

// Closing at 00:00 or later means the end is on the next day.
const endsNextDay = (hours: [string, string]) => hours[1] !== "" && minutes(hours[1]) <= minutes(hours[0] || "00:00");

// A holiday comes before the usual hours of the week.
function hoursOn(supplier: Supplier, date: string): [string, string] | null {
  const holiday = supplier.holidays?.[date];
  if (holiday) return holiday.closed ? null : ["", holiday.until ?? ""];
  return supplier.hours?.[String(dateOf(date).getDay() || 7)] ?? null;
}

// Without opening hours every day is possible.
function delivers(supplier: Supplier, date: string) {
  if (!hasHours(supplier)) return !supplier.holidays?.[date]?.closed;
  return hoursOn(supplier, date) !== null && !supplier.holidays?.[date]?.ordersOnly;
}

// An order comes with the next delivery, so its last day is the working day before that.
function orderDay(supplier: Supplier, date: string) {
  if (!hasHours(supplier)) return shiftDay(date, -1);
  for (let back = 1; back < 15; back++) {
    const before = shiftDay(date, -back);
    if (hoursOn(supplier, before)) return before;
  }
  return "";
}

// Why nothing can come on this date: they do not deliver, or it is too late to order.
export function deliveryProblem(supplier: Supplier, date: string, now: Date): Text | null {
  const on = shortDate(date);
  if (!delivers(supplier, date)) {
    return { bg: `${supplier.name} не доставя на ${on}`, en: `${supplier.name} does not deliver on ${on}` };
  }
  const last = orderDay(supplier, date);
  const hours = last ? hoursOn(supplier, last) : null;
  if (!hours?.[1]) return null;
  const end = new Date(`${endsNextDay(hours) ? shiftDay(last, 1) : last}T${hours[1]}:00`);
  if (now < end) return null;
  return {
    bg: `Срокът за доставка на ${on} беше ${shortDate(last)} в ${hours[1]}`,
    en: `Orders for ${on} closed on ${shortDate(last)} at ${hours[1]}`,
  };
}

export function nextDelivery(supplier: Supplier, now: Date) {
  let days = 1;
  while (days < 20 && deliveryProblem(supplier, addDays(now, days), now)) days++;
  return addDays(now, days);
}

export type LastOrder = { order: string; until: string; delivery: string; next: string };

// The last chances to order before a holiday break, in the next two weeks.
export function lastOrders(supplier: Supplier, now: Date): LastOrder[] {
  const found: LastOrder[] = [];
  for (let days = 1; days <= 15; days++) {
    const delivery = addDays(now, days);
    if (!supplier.holidays?.[shiftDay(delivery, 1)]?.closed || !delivers(supplier, delivery)) continue;
    let gap = 1;
    while (gap < 20 && !delivers(supplier, shiftDay(delivery, gap))) gap++;
    const order = orderDay(supplier, delivery);
    if (order < day(now) || deliveryProblem(supplier, delivery, now)) continue;
    found.push({ order, until: hoursOn(supplier, order)?.[1] ?? "", delivery, next: shiftDay(delivery, gap) });
  }
  return found;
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
  last?: LastOrder; // today is the last day to order before a holiday break
};

export function shopStatus(supplier: Supplier, orders: Order[], now: Date): ShopStatus {
  const at = (date: Date) => hoursOn(supplier, day(date));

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
  const last = lastOrders(supplier, now).find(({ order }) => order === day(now));
  return {
    worksToday: true,
    from,
    to,
    left,
    early: from !== "" && minute < minutes(from),
    ordered,
    skipped,
    due: !ordered && !skipped && left > 0 && (last !== undefined || (supplier.remind !== false && left <= lead)),
    last,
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
