"use client";

import { useText } from "@/lib/i18n";
import { useOrders } from "./context";
import { addDays, day, money, normalize, percent, productCount, quantity, shortDate, unitName, unitPrice, wholeMoney } from "./format";
import { byTimeLeft, duration, hasHours, shopStatus } from "./hours";
import { HolidayList } from "./holidays";
import { Icon, SupplierTile, Tile } from "./icons";
import { invoiceMissing, invoiceTotal, lineIncrease, previousPrice } from "./invoice-math";
import type { Invoice } from "./types";
import { Bar, card, heading, listRow, soft } from "./ui";
import { changeDraft } from "./use-draft";

const DAYS = 14;

export function TodayScreen() {
  const { t, lang } = useText();
  const { kitchen, openSheet } = useOrders();
  const waiting = kitchen.orders.filter((order) => order.status === "sent");

  return (
    <div className="grid gap-7">
      <Hero />
      {waiting.length > 0 && (
        <section className="grid gap-3">
          <h2 className={heading}>{t({ bg: "Чакат доставка", en: "Waiting for delivery" })}</h2>
          <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3">
            {waiting.map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => openSheet({ type: "order", id: order.id })}
                className={`${card} grid w-[min(17rem,78vw)] shrink-0 snap-start content-start gap-2 text-left`}
              >
                <span className="mb-1 flex items-center gap-3">
                  <SupplierTile name={order.supplierName} />
                  <span className="min-w-0">
                    <b className="block break-words">{order.supplierName}</b>
                    <span className="text-sm text-muted">
                      {t({ bg: "за", en: "for" })} {shortDate(order.due)}
                    </span>
                  </span>
                </span>
                {order.lines.slice(0, 4).map((line) => (
                  <span key={line.product} className="flex justify-between gap-3 text-[15px]">
                    <span className="min-w-0 break-words">{line.name}</span>
                    <b className="whitespace-nowrap">
                      {quantity(line.qty)} {unitName(line.unit, lang)}
                    </b>
                  </span>
                ))}
                {order.lines.length > 4 && (
                  <span className="text-sm text-muted">
                    {t({ bg: "и още", en: "and" })} {order.lines.length - 4} {t({ bg: "", en: "more" })}
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      )}
      <WorkingToday />
      <HolidayList />
      <Report />
    </div>
  );
}

function useStatuses() {
  const { kitchen, now } = useOrders();
  return kitchen.suppliers.map((supplier) => ({ supplier, status: shopStatus(supplier, kitchen.orders, now) }));
}

function Hero() {
  const { t } = useText();
  const { kitchen } = useOrders();
  const open = useStatuses().filter(({ status }) => status.worksToday);
  const checked = open.filter(({ status }) => status.ordered || status.skipped);
  const next = open.filter(({ status }) => !status.ordered && !status.skipped && status.left > 0).sort(byTimeLeft)[0];
  const products = new Set([...kitchen.products.values()].map((product) => normalize(product.name))).size;

  return (
    <section className="relative grid min-h-64 content-end gap-2 overflow-hidden rounded-[1.9rem] bg-[light-dark(#0b5a53,#12403b)] p-5 text-white">
      <Vegetables />
      {open.length > 0 ? (
        <>
          <p className="relative font-semibold text-white/85">{t({ bg: "Проверени днес", en: "Checked today" })}</p>
          <p className="relative text-6xl leading-none font-extrabold">
            {checked.length}
            <span className="ml-2 text-lg font-semibold">
              {t({ bg: `от ${open.length}`, en: `of ${open.length}` })}
            </span>
          </p>
          <div className="relative mt-1 h-2.5 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-[#ffd84d]" style={{ width: `${(checked.length / open.length) * 100}%` }} />
          </div>
          <p className="relative text-white/85">
            {next
              ? `${t({ bg: "Следваща", en: "Next" })}: ${next.supplier.name}${next.status.to ? `, ${t({ bg: "до", en: "until" })} ${next.status.to}` : ""}`
              : t({ bg: "Няма какво да чака.", en: "Nothing is waiting." })}
          </p>
        </>
      ) : (
        <>
          <p className="relative font-semibold text-white/85">{t({ bg: "Маркет лист", en: "Market list" })}</p>
          <p className="relative text-6xl leading-none font-extrabold">
            {products}
            <span className="ml-2 text-lg font-semibold">
              {products === 1 ? t({ bg: "продукт", en: "product" }) : t({ bg: "продукта", en: "products" })}
            </span>
          </p>
        </>
      )}
      <div className="relative mt-3 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => changeDraft({ tab: "order", supplier: "" })}
          className="min-h-14 rounded-2xl bg-white px-2 font-bold text-[#0b5a53]"
        >
          {t({ bg: "Нова заявка", en: "New order" })}
        </button>
        <button type="button" onClick={() => changeDraft({ tab: "invoice" })} className="min-h-14 rounded-2xl bg-white/15 px-2 font-bold">
          {t({ bg: "Нова фактура", en: "New invoice" })}
        </button>
      </div>
    </section>
  );
}

function WorkingToday() {
  const { t } = useText();
  const { openSheet } = useOrders();
  const all = useStatuses();
  if (!all.length) {
    return (
      <section className={`${card} grid justify-items-start gap-3`}>
        <h2 className={heading}>{t({ bg: "Започни с фирмите и продуктите", en: "Start with suppliers and products" })}</h2>
        <p className="text-muted">
          {t({
            bg: "Постави списък от Excel или добави първата фирма на ръка.",
            en: "Paste a list from Excel or add the first supplier by hand.",
          })}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={soft} onClick={() => openSheet({ type: "import" })}>
            <Icon name="down" />
            {t({ bg: "Постави списък", en: "Paste a list" })}
          </button>
          <button type="button" className={soft} onClick={() => openSheet({ type: "supplier" })}>
            <Icon name="store" />
            {t({ bg: "Нова фирма", en: "New supplier" })}
          </button>
        </div>
      </section>
    );
  }
  if (!all.some(({ supplier }) => hasHours(supplier))) {
    return (
      <section className={`${card} grid justify-items-start gap-3`}>
        <Tile hue={170}>
          <Icon name="clock" />
        </Tile>
        <h2 className={heading}>{t({ bg: "Кога работят фирмите?", en: "When are the suppliers open?" })}</h2>
        <p className="text-muted">
          {t({
            bg: "Отбележи работните им дни и тук ще виждаш към кои още няма заявка. С въведен час ще има и напомняне преди затваряне.",
            en: "Mark their working days to see here who has no order yet. With a closing time there is a reminder too.",
          })}
        </p>
        <button type="button" className={soft} onClick={() => openSheet({ type: "suppliers" })}>
          {t({ bg: "Въведи работно време", en: "Add opening hours" })}
        </button>
      </section>
    );
  }

  const waiting = all
    .filter(({ status }) => status.worksToday && status.left > 0 && !status.ordered && !status.skipped)
    .sort(byTimeLeft);
  const rest = [
    { label: t({ bg: "Пуснати", en: "Ordered" }), list: all.filter(({ status }) => status.ordered) },
    { label: t({ bg: "Няма нужда днес", en: "Nothing needed" }), list: all.filter(({ status }) => status.skipped && !status.ordered) },
    {
      label: t({ bg: "Вече затворени", en: "Already closed" }),
      list: all.filter(({ status }) => status.worksToday && status.left <= 0 && !status.ordered && !status.skipped),
    },
    { label: t({ bg: "Без въведено време", en: "No opening hours" }), list: all.filter(({ supplier }) => !hasHours(supplier)) },
  ].filter(({ list }) => list.length);

  return (
    <section className="grid gap-3">
      <h2 className={heading}>{t({ bg: "Работят днес", en: "Open today" })}</h2>
      <div className={`${card} py-1`}>
        {waiting.map(({ supplier, status }) => (
          <button
            key={supplier.id}
            type="button"
            onClick={() => changeDraft({ tab: "order", supplier: supplier.key })}
            className={listRow}
          >
            <SupplierTile name={supplier.name} />
            <span className="min-w-0 flex-1">
              <b className="block break-words">{supplier.name}</b>
              <span className={`text-sm ${status.due ? "font-bold text-danger" : "text-muted"}`}>
                {status.last ? t({ bg: "последна заявка преди почивката", en: "last order before the break" }) : status.due ? t({ bg: "провери за заявка", en: "check for an order" }) : t({ bg: "няма заявка днес", en: "no order today" })}
              </span>
            </span>
            <span className="text-right text-sm text-muted">
              {status.to ? (
                <>
                  <b className="block text-base text-foreground">{status.to}</b>
                  {t({ bg: "още", en: "in" })} {t(duration(status.left))}
                </>
              ) : (
                t({ bg: "без час", en: "no time" })
              )}
            </span>
          </button>
        ))}
        {!waiting.length && (
          <p className="py-3">{t({ bg: "Няма фирми, които чакат проверка.", en: "No suppliers are waiting for a check." })}</p>
        )}
      </div>
      <div className="grid gap-1 text-sm text-muted">
        {rest.map(({ label, list }) => (
          <p key={label}>
            {label}: {list.map(({ supplier }) => supplier.name).join(", ")}
          </p>
        ))}
      </div>
    </section>
  );
}

function Report() {
  const { t } = useText();
  const { kitchen, now, openSheet } = useOrders();
  if (!kitchen.invoices.length) return null;

  const days = Array.from({ length: DAYS }, (_, index) => addDays(now, index - DAYS + 1));
  const recent = kitchen.invoices.filter((invoice) => invoice.date >= days[0] && invoice.date <= day(now));
  const increase = (invoice: Invoice) =>
    invoice.lines.reduce(
      (sum, line) => sum + lineIncrease(line, previousPrice(kitchen.history(line.product), invoice.id, invoice.date, line.unit)),
      0,
    );

  const byDay = new Map<string, number>();
  const bySupplier = new Map<string, number>();
  for (const invoice of recent) {
    const total = invoiceTotal(invoice);
    byDay.set(invoice.date, (byDay.get(invoice.date) ?? 0) + total);
    bySupplier.set(invoice.supplierName, (bySupplier.get(invoice.supplierName) ?? 0) + total);
  }
  const total = [...byDay.values()].reduce((sum, value) => sum + value, 0);
  const topDay = Math.max(1, ...byDay.values());
  const topSupplier = Math.max(1, ...bySupplier.values());
  const changed = recent.reduce((sum, invoice) => sum + increase(invoice), 0);
  const missing = recent.reduce((sum, invoice) => sum + invoiceMissing(invoice), 0);

  const rises = recent
    .flatMap((invoice) =>
      invoice.lines.map((line, index) => {
        const before = previousPrice(kitchen.history(line.product), invoice.id, invoice.date, line.unit);
        const change = before && line.price ? line.price / before.price - 1 : 0;
        return { key: `${invoice.id}-${index}`, invoice, line, before, change };
      }),
    )
    .filter(({ change }) => change > 0.005)
    .sort((a, b) => b.change - a.change)
    .slice(0, 5);

  return (
    <>
      <section className="grid gap-3">
        <h2 className={heading}>{t({ bg: "Последните 14 дни", en: "Last 14 days" })}</h2>
        <div className="grid grid-cols-2 gap-3">
          <div className={`${card} col-span-2`}>
            <p className="text-sm text-muted">{t({ bg: "Покупки без ДДС", en: "Purchases without VAT" })}</p>
            <p className="text-4xl font-extrabold">{wholeMoney(total)}</p>
            <div className="mt-4 flex h-24 items-end gap-1.5" role="img" aria-label={t({ bg: "Покупки по дни", en: "Purchases by day" })}>
              {days.map((date) => (
                <span
                  key={date}
                  title={`${shortDate(date)} ${money(byDay.get(date) ?? 0)}`}
                  className={`min-h-2 flex-1 rounded-md ${byDay.has(date) ? "bg-accent" : "bg-background"}`}
                  style={{ height: `${((byDay.get(date) ?? 0) / topDay) * 100}%` }}
                />
              ))}
            </div>
            <p className="mt-2 flex justify-between text-sm text-muted">
              <span>{shortDate(days[0])}</span>
              <span>{t({ bg: "днес", en: "today" })}</span>
            </p>
          </div>
          <div className={card}>
            <p className="text-sm text-muted">{t({ bg: "Промяна в цените", en: "Price changes" })}</p>
            <p className={`text-2xl font-extrabold ${changed > 0.005 ? "text-danger" : ""}`}>
              {changed > 0.005 && "+"}
              {money(changed)}
            </p>
          </div>
          <div className={card}>
            <p className="text-sm text-muted">{t({ bg: "Фактурирано, но недошло", en: "Invoiced, not delivered" })}</p>
            <p className={`text-2xl font-extrabold ${missing > 0.005 ? "text-danger" : ""}`}>{money(missing)}</p>
          </div>
        </div>
      </section>

      {bySupplier.size > 0 && (
        <section className="grid gap-3">
          <h2 className={heading}>{t({ bg: "По фирми", en: "By supplier" })}</h2>
          <div className={card}>
            {[...bySupplier]
              .sort((a, b) => b[1] - a[1])
              .map(([name, value]) => (
                <Bar key={name} label={name} value={money(value)} share={value / topSupplier} />
              ))}
          </div>
        </section>
      )}

      {rises.length > 0 && (
        <section className="grid gap-3">
          <h2 className={heading}>{t({ bg: "Най-големи поскъпвания", en: "Biggest price rises" })}</h2>
          <div className={`${card} py-1`}>
            {rises.map(({ key, invoice, line, before, change }) => (
              <div key={key} className={listRow}>
                <span className="min-w-0 flex-1">
                  <b className="block break-words">{line.name}</b>
                  <span className="text-sm text-muted">
                    {invoice.supplierName}, {unitPrice(before!.price)} → {unitPrice(line.price!)}
                  </span>
                </span>
                <b className="rounded-full bg-danger/10 px-3 py-1 text-sm text-danger">+{percent(change)}</b>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="grid gap-3">
        <h2 className={heading}>{t({ bg: "Фактури", en: "Invoices" })}</h2>
        <div className={`${card} py-1`}>
          {kitchen.invoices.slice(0, 20).map((invoice) => {
            const lost = invoiceMissing(invoice);
            const rise = increase(invoice);
            return (
              <button key={invoice.id} type="button" onClick={() => openSheet({ type: "invoice", id: invoice.id })} className={listRow}>
                <SupplierTile name={invoice.supplierName} />
                <span className="min-w-0 flex-1">
                  <b className="block break-words">{invoice.supplierName}</b>
                  <span className="text-sm text-muted">
                    {shortDate(invoice.date)} {invoice.number && `№ ${invoice.number}`}, {t(productCount(invoice.lines.length))}
                  </span>
                </span>
                <span className="text-right text-sm whitespace-nowrap">
                  <b className="block text-base">{money(invoiceTotal(invoice))}</b>
                  {lost > 0.005 ? (
                    <span className="font-bold text-danger">
                      {t({ bg: "липса", en: "missing" })} {money(lost)}
                    </span>
                  ) : rise > 0.005 ? (
                    <span className="font-bold text-danger">
                      +{money(rise)} {t({ bg: "цени", en: "prices" })}
                    </span>
                  ) : (
                    <span className="text-muted">{t({ bg: "без разлики", en: "no differences" })}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}

function Vegetables() {
  return (
    <svg viewBox="0 0 250 220" aria-hidden="true" className="absolute -top-5 -right-6 w-[min(56%,15rem)]">
      <path d="M150 196C96 178 62 132 66 74c50 6 92 42 98 104z" fill="#2f9c69" />
      <path d="M150 196C128 150 104 112 66 74c50 6 92 42 98 104z" fill="#5cc48d" />
      <circle cx="92" cy="150" r="42" fill="#ffd84d" />
      <circle cx="92" cy="150" r="34" fill="#fff3b8" />
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <path key={angle} d="M92 145 82 122q10-6 20 0z" transform={`rotate(${angle} 92 150)`} fill="#ffca28" />
      ))}
      <path d="M172 48c44-10 78 20 78 64s-32 76-76 76-74-32-74-74 28-70 72-66z" fill="#f0553a" />
      <path d="M250 112c0 44-32 76-76 76-28 0-51-13-64-34 60 18 116-10 124-82 10 11 16 25 16 40z" fill="#cf3d25" />
      <ellipse cx="136" cy="88" rx="9" ry="17" transform="rotate(35 136 88)" fill="#ff9c85" />
      <path
        d="M172 50c-14-12-30-12-40-6 10 2 14 8 18 14-8 2-14 8-16 16 10-6 20-6 28-2 0 10 6 18 14 22-2-10 2-18 8-24 10 0 18 4 24 12 2-12-4-22-14-26 6-6 14-8 22-6-8-10-24-12-36-2 0-8 4-16 10-20l-10-6c-6 8-8 18-8 28z"
        fill="#5cc48d"
      />
    </svg>
  );
}
