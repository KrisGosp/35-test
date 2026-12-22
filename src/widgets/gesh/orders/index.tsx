"use client";

import { useCallback, useEffect, useState } from "react";
import { useText } from "@/lib/i18n";
import type { Text } from "@/widgets/types";
import { OrdersContext, type SheetState } from "./context";
import { byTimeLeft, duration, shopStatus } from "./hours";
import { Icon, type IconName } from "./icons";
import { ImportSheet } from "./import-sheet";
import { InvoiceScreen, SavedInvoiceSheet } from "./invoice-screen";
import { CartSheet, OrderScreen, SavedOrderSheet } from "./order-screen";
import { ProductSheet } from "./product-sheet";
import { ProductsScreen } from "./products-screen";
import { SupplierSheet, SuppliersSheet } from "./supplier-sheets";
import { TodayScreen } from "./today-screen";
import type { Tab } from "./types";
import { Problem } from "./ui";
import { changeDraft, useDraft } from "./use-draft";
import { useKitchen } from "./use-kitchen";
import { day, shortDate } from "./format";

const TABS: { tab: Tab; icon: IconName; name: Text }[] = [
  { tab: "today", icon: "today", name: { bg: "Днес", en: "Today" } },
  { tab: "order", icon: "order", name: { bg: "Заявка", en: "Order" } },
  { tab: "invoice", icon: "receipt", name: { bg: "Фактура", en: "Invoice" } },
  { tab: "products", icon: "tag", name: { bg: "Продукти", en: "Products" } },
];

export function Orders() {
  const { t } = useText();
  const kitchen = useKitchen();
  const { tab } = useDraft();
  const [now, setNow] = useState(() => new Date());
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [message, setMessage] = useState("");
  const notify = useCallback((text: string) => setMessage(text), []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  // The server also renders this, so nothing below may depend on the time or the device.
  if (kitchen.loading) return <p className="text-muted">{t({ bg: "Зареждане…", en: "Loading…" })}</p>;

  const close = () => setSheet(null);

  return (
    <OrdersContext value={{ kitchen, now, openSheet: setSheet, notify }}>
      <div className="grid gap-5">
        {kitchen.error && (
          <Problem>
            {kitchen.error === "save"
              ? t({ bg: "Промяната не се запази. Опитай пак.", en: "The change was not saved. Try again." })
              : t({ bg: "Данните не се заредиха. Презареди страницата.", en: "The data did not load. Reload the page." })}
          </Problem>
        )}
        <Reminder kitchen={kitchen} now={now} />

        <nav aria-label={t({ bg: "Екрани", en: "Screens" })} className="sticky top-[4.5rem] z-[5] flex gap-1 rounded-3xl bg-surface/95 p-1.5 shadow-md">
          {TABS.map(({ tab: target, icon, name }) => (
            <button
              key={target}
              type="button"
              aria-current={tab === target ? "page" : undefined}
              onClick={() => {
                changeDraft({ tab: target });
                window.scrollTo({ top: 0 });
              }}
              className={`grid min-h-14 min-w-0 flex-1 place-items-center content-center gap-0.5 rounded-[1.1rem] text-[13px] font-semibold ${
                tab === target ? "bg-accent-soft text-accent" : "text-muted"
              }`}
            >
              <Icon name={icon} />
              {t(name)}
            </button>
          ))}
        </nav>

        {tab === "today" && <TodayScreen />}
        {tab === "order" && <OrderScreen />}
        {tab === "invoice" && <InvoiceScreen />}
        {tab === "products" && <ProductsScreen />}
      </div>

      {sheet?.type === "suppliers" && <SuppliersSheet onClose={close} />}
      {sheet?.type === "supplier" && <SupplierSheet key={sheet.id} id={sheet.id} onClose={close} />}
      {sheet?.type === "product" && <ProductSheet {...sheet} onClose={close} />}
      {sheet?.type === "import" && <ImportSheet onClose={close} />}
      {sheet?.type === "cart" && <CartSheet onClose={close} />}
      {sheet?.type === "order" && <SavedOrderSheet id={sheet.id} onClose={close} />}
      {sheet?.type === "invoice" && <SavedInvoiceSheet id={sheet.id} onClose={close} />}

      <div role="status" className="pointer-events-none fixed inset-x-4 top-4 z-30 flex justify-center">
        {message && (
          // A popover is drawn above an open sheet.
          <p
            key={message}
            popover="manual"
            ref={(element) => element?.showPopover()}
            className="fixed top-4 bottom-auto mx-auto max-w-[calc(100vw-2rem)] rounded-3xl bg-foreground px-5 py-3 font-semibold text-background shadow-lg"
          >
            {message}
          </p>
        )}
      </div>
    </OrdersContext>
  );
}

// Shown on every screen when a supplier closes soon and has no order today.
function Reminder({ kitchen, now }: { kitchen: ReturnType<typeof useKitchen>; now: Date }) {
  const { t } = useText();
  const due = kitchen.suppliers
    .map((supplier) => ({ supplier, status: shopStatus(supplier, kitchen.orders, now) }))
    .filter(({ status }) => status.due)
    .sort((a, b) => Number(Boolean(b.status.last)) - Number(Boolean(a.status.last)) || byTimeLeft(a, b));
  const first = due[0];
  if (!first) return null;

  const { supplier, status } = first;
  const { last } = status;
  const until = last?.until ? { bg: `, до ${last.until}`, en: `, until ${last.until}` } : { bg: "", en: "" };
  const left = duration(status.to ? status.left : 0);
  const others = due.slice(1).map((item) => item.supplier.name).join(", ");
  return (
    <div role="alert" className="grid gap-3 rounded-3xl bg-danger/10 p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-danger text-background">
          <Icon name="bell" />
        </span>
        <p className="font-semibold">
          {last ? t({
            bg: `Днес е последната заявка към ${supplier.name} преди почивката${until.bg}. Доставят на ${shortDate(last.delivery)}, после чак на ${shortDate(last.next)}`,
            en: `Today is the last order to ${supplier.name} before the break${until.en}. They deliver on ${shortDate(last.delivery)}, then on ${shortDate(last.next)}`,
          }) : t({
            bg: `${supplier.name} затваря в ${status.to}, след ${left.bg}. Днес няма заявка.`,
            en: `${supplier.name} closes at ${status.to}, in ${left.en}. No order today.`,
          })}
          {others && ` ${t({ bg: "Чакат и", en: "Also waiting" })}: ${others}.`}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => changeDraft({ tab: "order", supplier: supplier.key })}
          className="min-h-12 rounded-2xl bg-danger font-bold text-background"
        >
          {t({ bg: "Провери", en: "Check" })}
        </button>
        <button
          type="button"
          onClick={() => kitchen.updateSupplier(supplier.id, { skip: day(now) })}
          className="min-h-12 rounded-2xl bg-surface font-bold text-danger"
        >
          {t({ bg: "Няма нужда днес", en: "Nothing needed today" })}
        </button>
      </div>
    </div>
  );
}
