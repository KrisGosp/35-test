"use client";

import { useState } from "react";
import { useText } from "@/lib/i18n";
import { useOrders } from "./context";
import { newProductId, normalize, productCount } from "./format";
import { DEFAULT_LEAD, parseClock, shopStatus, statusText, WEEKDAYS } from "./hours";
import { SupplierTile } from "./icons";
import type { Hours } from "./types";
import { ConfirmButton, field, heading, Labelled, listRow, primary, Problem, Sheet, soft } from "./ui";
import { changeDraft, setQuantity, useDraft } from "./use-draft";
import type { ProductChange } from "./use-kitchen";

export function SuppliersSheet({ onClose }: { onClose: () => void }) {
  const { t } = useText();
  const { kitchen, now, openSheet } = useOrders();

  return (
    <Sheet title={t({ bg: "Фирми", en: "Suppliers" })} onClose={onClose}>
      <button type="button" className={primary} onClick={() => openSheet({ type: "supplier" })}>
        {t({ bg: "Нова фирма", en: "New supplier" })}
      </button>
      <div>
        {kitchen.suppliers.map((supplier) => (
          <button key={supplier.id} type="button" onClick={() => openSheet({ type: "supplier", id: supplier.id })} className={listRow}>
            <SupplierTile name={supplier.name} />
            <span className="min-w-0 flex-1">
              <b className="block break-words">{supplier.name}</b>
              <span className="text-sm text-muted">{t(productCount(kitchen.productsOf(supplier.key).length))}</span>
            </span>
            <span className="max-w-[45%] text-right text-sm text-muted">
              {t(statusText(supplier, shopStatus(supplier, kitchen.orders, now)))}
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

type DayForm = { open: boolean; from: string; to: string };

export function SupplierSheet({ id, onClose }: { id?: string; onClose: () => void }) {
  const { t } = useText();
  const { kitchen, notify, openSheet } = useOrders();
  const { quantities } = useDraft();
  const supplier = kitchen.suppliers.find((item) => item.id === id);
  const products = supplier ? kitchen.productsOf(supplier.key) : [];
  const others = kitchen.suppliers.filter((item) => item.id !== id);

  const [name, setName] = useState(supplier?.name ?? "");
  const [days, setDays] = useState<DayForm[]>(() =>
    WEEKDAYS.map((_, index) => {
      const hours = supplier?.hours?.[String(index + 1)];
      return { open: Boolean(hours), from: hours?.[0] ?? "", to: hours?.[1] ?? "" };
    }),
  );
  const [lead, setLead] = useState(supplier?.remind === false ? 0 : (supplier?.lead ?? DEFAULT_LEAD));
  const [target, setTarget] = useState(others[0]?.key ?? "");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  function changeDay(index: number, change: Partial<DayForm>) {
    setDays(days.map((item, at) => (at === index ? { ...item, ...change } : item)));
  }

  function toggleDay(index: number, open: boolean) {
    // A new day starts with the hours of the last day that has some.
    const like = days.findLast((item) => item.open && (item.from || item.to));
    const { from, to } = days[index];
    changeDay(index, open && !from && !to && like ? { open, from: like.from, to: like.to } : { open });
  }

  // "1500" turns into "15:00" as soon as it is complete.
  function typeTime(index: number, side: "from" | "to", value: string) {
    changeDay(index, { [side]: /^\d{4}$/.test(value) ? (parseClock(value) ?? value) : value });
  }

  async function save() {
    const title = name.trim();
    if (!title) return setProblem(t({ bg: "Напиши име на фирмата.", en: "Type the name of the supplier." }));
    if (others.some((item) => normalize(item.name) === normalize(title))) {
      return setProblem(t({ bg: "Вече има фирма с това име.", en: "There is already a supplier with this name." }));
    }
    const hours: Hours = {};
    for (const [index, { open, from, to }] of days.entries()) {
      const start = from.trim() ? parseClock(from) : "";
      const end = to.trim() ? parseClock(to) : "";
      if (open && (start === null || end === null || (start && start === end))) {
        return setProblem(`${t(WEEKDAYS[index].long)}: ${t({ bg: "провери часовете.", en: "check the hours." })}`);
      }
      hours[String(index + 1)] = open ? [start ?? "", end ?? ""] : null;
    }

    const change = { name: title, hours, lead: lead || DEFAULT_LEAD, remind: lead > 0 };
    setSaving(true);
    const saved = supplier ? await kitchen.updateSupplier(supplier.id, change) : await kitchen.addSupplier(change);
    setSaving(false);
    if (!saved) return setProblem(t({ bg: "Фирмата не се запази. Опитай пак.", en: "The supplier was not saved. Try again." }));
    if (typeof saved === "string") changeDraft({ supplier: saved });
    notify(t({ bg: "Запазено.", en: "Saved." }));
    onClose();
  }

  // Prices stay in the invoices of the old supplier. A product the target already has is not doubled.
  async function moveProducts() {
    const moves = products.map((product) => {
      const existing = kitchen.sameProduct(product.name).find((item) => item.supplier === target);
      return { product, existing, newId: existing?.id ?? newProductId() };
    });
    const changes: ProductChange[] = moves.flatMap(({ product, existing, newId }) => [
      ...(existing
        ? []
        : [
            {
              supplier: target,
              id: newId,
              product: {
                name: product.name,
                unit: product.unit,
                group: product.group,
                order: product.order,
                ...(product.priority ? { priority: product.priority } : {}),
              },
            },
          ]),
      { supplier: product.supplier, id: product.id, product: null },
    ]);
    if (!(await kitchen.saveProducts(changes))) return;
    for (const { product, newId } of moves) {
      const amount = quantities[product.supplier]?.[product.id];
      if (!amount) continue;
      setQuantity(product.supplier, product.id, null);
      if (!quantities[target]?.[newId]) setQuantity(target, newId, amount);
    }
    notify(t({ bg: "Продуктите са преместени.", en: "The products are moved." }));
    onClose();
  }

  return (
    <Sheet title={supplier?.name ?? t({ bg: "Нова фирма", en: "New supplier" })} onClose={onClose}>
      <Labelled label={t({ bg: "Име", en: "Name" })}>
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} className={field} />
      </Labelled>

      <section className="grid gap-2">
        <h3 className={heading}>{t({ bg: "Работно време", en: "Opening hours" })}</h3>
        <p className="text-sm text-muted">
          {t({
            bg: "Отметни дните, в които работят. Часът не е задължителен: можеш да впишеш и само „до“. Пиши само цифрите, 1500 става 15:00.",
            en: "Tick the days they work. Hours are optional, and the closing time alone is enough. Type only digits: 1500 becomes 15:00.",
          })}
        </p>
        {days.map((item, index) => {
          const { short, long } = WEEKDAYS[index];
          return (
            <div key={long.en} className="grid grid-cols-[5.5rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
              <label className="flex min-h-12 cursor-pointer items-center gap-2.5 font-semibold">
                <input
                  type="checkbox"
                  checked={item.open}
                  onChange={(event) => toggleDay(index, event.target.checked)}
                  className="size-6 shrink-0 accent-accent"
                />
                {t(short)}
              </label>
              {(["from", "to"] as const).map((side) => (
                <input
                  key={side}
                  value={item.open ? item[side] : ""}
                  disabled={!item.open}
                  onChange={(event) => typeTime(index, side, event.target.value)}
                  onBlur={() => changeDay(index, { [side]: parseClock(item[side]) ?? item[side] })}
                  onFocus={(event) => event.target.select()}
                  inputMode="numeric"
                  maxLength={5}
                  autoComplete="off"
                  placeholder="--:--"
                  aria-label={`${t(long)} ${side === "from" ? t({ bg: "от", en: "from" }) : t({ bg: "до", en: "until" })}`}
                  className={`${field} px-2 text-center font-semibold disabled:opacity-40`}
                />
              ))}
            </div>
          );
        })}
        <button
          type="button"
          className="min-h-11 justify-self-start font-bold text-accent"
          onClick={() => {
            const first = days.find((item) => item.open);
            if (first) setDays(days.map((item) => (item.open ? first : item)));
          }}
        >
          {t({ bg: "Всички отметнати дни като първия", en: "All ticked days like the first one" })}
        </button>
      </section>

      <Labelled label={t({ bg: "Напомни ми да проверя за заявка", en: "Remind me to check for an order" })}>
        <select value={lead} onChange={(event) => setLead(Number(event.target.value))} className={field}>
          <option value={0}>{t({ bg: "Не ми напомняй", en: "No reminder" })}</option>
          <option value={30}>{t({ bg: "30 минути преди затваряне", en: "30 minutes before closing" })}</option>
          <option value={60}>{t({ bg: "1 час преди затваряне", en: "1 hour before closing" })}</option>
          <option value={90}>{t({ bg: "Час и половина преди затваряне", en: "1.5 hours before closing" })}</option>
          <option value={120}>{t({ bg: "2 часа преди затваряне", en: "2 hours before closing" })}</option>
          <option value={180}>{t({ bg: "3 часа преди затваряне", en: "3 hours before closing" })}</option>
        </select>
      </Labelled>

      <Problem>{problem}</Problem>
      <button type="button" className={primary} disabled={saving} onClick={save}>
        {t({ bg: "Запази", en: "Save" })}
      </button>

      {products.length > 0 && others.length > 0 && (
        <section className="grid gap-2">
          <h3 className={heading}>{t({ bg: "Премести продуктите", en: "Move the products" })}</h3>
          <Labelled label={`${t({ bg: "Към фирма", en: "To supplier" })} (${t(productCount(products.length))})`}>
            <select value={target} onChange={(event) => setTarget(event.target.value)} className={field}>
              {others.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.name}
                </option>
              ))}
            </select>
          </Labelled>
          <ConfirmButton onConfirm={moveProducts}>{t({ bg: "Премести всички", en: "Move all" })}</ConfirmButton>
        </section>
      )}
      {supplier && (
        <ConfirmButton
          ask={
            products.length
              ? t({ bg: `Трие и ${products.length} продукта. Натисни пак`, en: `Also deletes ${products.length} products. Tap again` })
              : undefined
          }
          onConfirm={async () => {
            if (await kitchen.removeSupplier(supplier)) onClose();
          }}
        >
          {t({ bg: "Изтрий фирмата", en: "Delete the supplier" })}
        </ConfirmButton>
      )}
      <button type="button" className={soft} onClick={() => openSheet({ type: "suppliers" })}>
        {t({ bg: "Всички фирми", en: "All suppliers" })}
      </button>
    </Sheet>
  );
}
