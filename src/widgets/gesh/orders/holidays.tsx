"use client";

// Holiday dates of the suppliers: the list on the first screen and the form in the supplier window.
import { useState } from "react";
import { useText } from "@/lib/i18n";
import type { Text } from "@/widgets/types";
import { useOrders } from "./context";
import { addDays, day, shortDate } from "./format";
import { lastOrders, parseClock } from "./hours";
import { SupplierTile } from "./icons";
import type { Holiday, Supplier } from "./types";
import { card, field, heading, Labelled, listRow, Problem, soft } from "./ui";

type Holidays = NonNullable<Supplier["holidays"]>;
type Range = { from: string; to: string; holiday: Holiday };

const MAX_DAYS = 31;
const nextDay = (date: string) => addDays(new Date(`${date}T12:00:00`), 1);

// Neighbouring dates with the same rule become one line.
function toRanges(holidays: Holidays, start: string): Range[] {
  const ranges: Range[] = [];
  for (const [date, holiday] of Object.entries(holidays).sort(([a], [b]) => a.localeCompare(b))) {
    if (date < start) continue;
    const last = ranges.at(-1);
    const same = last && nextDay(last.to) === date && JSON.stringify(last.holiday) === JSON.stringify(holiday);
    if (same) last.to = date;
    else ranges.push({ from: date, to: date, holiday });
  }
  return ranges;
}

function rangeText({ from, to, holiday }: Range): Text {
  const dates = from === to ? shortDate(from) : `${shortDate(from)}–${shortDate(to)}`;
  const text = (closed: string, until: string, ordersOnly: string, open: string) =>
    [
      holiday.closed ? closed : holiday.ordersOnly ? ordersOnly : holiday.until || holiday.note ? "" : open,
      holiday.until && `${until} ${holiday.until}`,
      holiday.note,
    ]
      .filter(Boolean)
      .join(", ");
  return {
    bg: `${dates} ${text("почиват", "заявки до", "само приемат заявки", "работят")}`,
    en: `${dates} ${text("closed", "orders until", "take orders only", "open")}`,
  };
}

export function HolidayList() {
  const { t } = useText();
  const { kitchen, now, openSheet } = useOrders();
  const end = addDays(now, 14);
  const list = kitchen.suppliers
    .map((supplier) => ({
      supplier,
      ranges: toRanges(supplier.holidays ?? {}, day(now)).filter(({ from }) => from <= end),
      last: lastOrders(supplier, now),
    }))
    .filter(({ ranges }) => ranges.length);
  if (!list.length) return null;

  return (
    <section className="grid gap-3">
      <h2 className={heading}>{t({ bg: "Празнично работно време", en: "Holiday hours" })}</h2>
      <div className={`${card} py-1`}>
        {list.map(({ supplier, ranges, last }) => (
          <button key={supplier.id} type="button" onClick={() => openSheet({ type: "supplier", id: supplier.id })} className={listRow}>
            <SupplierTile name={supplier.name} />
            <span className="grid min-w-0 flex-1 gap-0.5 text-[15px]">
              <b className="text-base break-words">{supplier.name}</b>
              {last.map(({ order, until, delivery }) => (
                <span key={delivery} className="font-semibold">
                  {t({ bg: "Последна заявка", en: "Last order" })}: {shortDate(order)}
                  {until && ` ${t({ bg: "до", en: "until" })} ${until}`}, {t({ bg: "доставка", en: "delivery" })} {shortDate(delivery)}
                </span>
              ))}
              {ranges.map((range) => (
                <span key={range.from} className={range.holiday.closed ? "font-semibold text-danger" : "text-muted"}>
                  {t(rangeText(range))}
                </span>
              ))}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function HolidayForm({ holidays, onChange }: { holidays: Holidays; onChange: (holidays: Holidays) => void }) {
  const { t } = useText();
  const { now } = useOrders();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [until, setUntil] = useState("");
  const [note, setNote] = useState("");
  const [ordersOnly, setOrdersOnly] = useState(false);
  const [problem, setProblem] = useState("");
  const today = day(now);

  function add(closed: boolean) {
    const end = to || from;
    const time = until.trim() ? parseClock(until) : "";
    if (!from || from < today || end < from) return setProblem(t({ bg: "Провери датите.", en: "Check the dates." }));
    if (!closed && time === null) return setProblem(t({ bg: "Провери часа.", en: "Check the time." }));
    const holiday: Holiday = closed
      ? { closed: true }
      : { ...(time ? { until: time } : {}), ...(ordersOnly ? { ordersOnly } : {}), ...(note.trim() ? { note: note.trim() } : {}) };
    // Old dates are dropped here, so the row does not grow every year.
    const changed = Object.fromEntries(Object.entries(holidays).filter(([date]) => date >= today));
    let date = from;
    for (let count = 0; date <= end && count < MAX_DAYS; count++) {
      changed[date] = holiday;
      date = nextDay(date);
    }
    onChange(changed);
    setProblem("");
    setFrom("");
    setTo("");
    setUntil("");
    setNote("");
    setOrdersOnly(false);
  }

  return (
    <section className="grid gap-3">
      <h3 className={heading}>{t({ bg: "Празнични дни", en: "Holidays" })}</h3>
      <p className="text-sm text-muted">
        {t({ bg: "За тези дати важат вместо обичайното време. Накрая натисни „Запази“.", en: "They replace the usual hours on these dates. Press “Save” at the end." })}
      </p>
      {toRanges(holidays, today).map((range) => (
        <div key={range.from} className="flex items-center gap-3">
          <span className={`min-w-0 flex-1 font-semibold break-words ${range.holiday.closed ? "text-danger" : ""}`}>{t(rangeText(range))}</span>
          <button
            type="button"
            className={soft}
            aria-label={`${t({ bg: "Махни", en: "Remove" })} ${shortDate(range.from)}`}
            onClick={() => onChange(Object.fromEntries(Object.entries(holidays).filter(([date]) => date < range.from || date > range.to)))}
          >
            {t({ bg: "Махни", en: "Remove" })}
          </button>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2">
        <Labelled label={t({ bg: "От дата", en: "From" })}>
          <input type="date" value={from} min={today} onChange={(event) => setFrom(event.target.value)} className={`${field} px-2`} />
        </Labelled>
        <Labelled label={t({ bg: "До дата (по желание)", en: "To (optional)" })}>
          <input type="date" value={to} min={from || today} onChange={(event) => setTo(event.target.value)} className={`${field} px-2`} />
        </Labelled>
        <Labelled label={t({ bg: "Заявки до час", en: "Orders until" })}>
          <input
            value={until}
            onChange={(event) => setUntil(/^\d{4}$/.test(event.target.value) ? (parseClock(event.target.value) ?? event.target.value) : event.target.value)}
            inputMode="numeric"
            maxLength={5}
            autoComplete="off"
            placeholder="--:--"
            className={field}
          />
        </Labelled>
        <Labelled label={t({ bg: "Бележка за деня", en: "Note for the day" })}>
          <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={60} className={field} />
        </Labelled>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 font-semibold">
        <input type="checkbox" checked={ordersOnly} onChange={(event) => setOrdersOnly(event.target.checked)} className="size-6 shrink-0 accent-accent" />
        {t({ bg: "Приемат заявки, но не доставят", en: "They take orders but do not deliver" })}
      </label>
      <Problem>{problem}</Problem>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={soft} onClick={() => add(true)}>
          {t({ bg: "Почиват", en: "Closed" })}
        </button>
        <button type="button" className={soft} onClick={() => add(false)}>
          {t({ bg: "Работят", en: "Open" })}
        </button>
      </div>
    </section>
  );
}
