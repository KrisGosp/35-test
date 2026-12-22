"use client";

import { useState, type KeyboardEvent } from "react";
import { useText } from "@/lib/i18n";
import { useOrders } from "./context";
import {
  countText, day, money, normalize, parseEntry, productCount, quantity, round, shortDate, unitName, unitPrice,
} from "./format";
import { shopStatus, statusText, deliveryProblem, nextDelivery } from "./hours";
import { GroupFilter, GroupHeading, groupProducts, type Family } from "./groups";
import { Icon, SupplierTile } from "./icons";
import { SupplierLabels } from "./priority";
import type { CatalogProduct, Order, OrderRow, ProductId, Supplier } from "./types";
import { card, ConfirmButton, copyText, field, heading, Labelled, NumberInput, primary, Problem, Sheet, soft } from "./ui";
import { changeDraft, setQuantity, useDraft } from "./use-draft";
import { byPriority } from "./use-kitchen";

const chip = "inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full py-2 pr-4 pl-2.5 font-semibold shadow-sm";

export function OrderScreen() {
  const { t } = useText();
  const { kitchen, now, openSheet } = useOrders();
  const { quantities, supplier: supplierKey } = useDraft();
  const supplier = kitchen.supplier(supplierKey); // undefined: the products of all suppliers
  const [query, setQuery] = useState("");
  const [chosenGroup, setChosenGroup] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);

  const search = normalize(query);
  // How many products are in each unfinished order. Deleted products do not count.
  const counts = new Map(
    kitchen.suppliers.map(({ key }) => [key, Object.keys(quantities[key] ?? {}).filter((id) => kitchen.products.has(id as ProductId)).length]),
  );

  if (!kitchen.suppliers.length) {
    return (
      <div className={`${card} grid justify-items-start gap-3`}>
        <h2 className={heading}>{t({ bg: "Още няма фирми", en: "No suppliers yet" })}</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={soft} onClick={() => openSheet({ type: "import" })}>
            {t({ bg: "Постави списък", en: "Paste a list" })}
          </button>
          <button type="button" className={soft} onClick={() => openSheet({ type: "supplier" })}>
            {t({ bg: "Нова фирма", en: "New supplier" })}
          </button>
        </div>
      </div>
    );
  }

  const matches = (product: CatalogProduct) => normalize(product.name).includes(search);
  const groups = groupProducts(kitchen, supplier?.key ?? "", matches);
  // A category that this supplier does not have is not a filter.
  const group = groups.some(({ title }) => title === chosenGroup) ? chosenGroup : null;
  // A search with a chosen supplier also shows what the others have.
  const others = supplier && search
    ? kitchen.suppliers
        .filter((item) => item.key !== supplier.key)
        .map((item) => ({ ...item, products: kitchen.productsOf(item.key).filter(matches) }))
        .filter(({ products }) => products.length)
    : [];

  const entry = parseEntry(query);
  const known = [search, normalize(entry.name)].flatMap((name) => kitchen.sameProduct(name));
  const isNew = search !== "" && !known.some((product) => !supplier || product.supplier === supplier.key);
  const last = supplier && kitchen.orders.find((order) => order.supplier === supplier.key);

  const repeat = (order: Order) => {
    for (const line of order.lines) if (kitchen.products.has(line.product)) setQuantity(order.supplier, line.product, line.qty);
  };

  // Enter goes to the next product, so a whole list can be typed without the mouse.
  function nextField(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
    const inputs = [...event.currentTarget.querySelectorAll("input")];
    const next = inputs[inputs.indexOf(event.target) + 1];
    if (next) next.focus();
    else event.target.blur();
  }

  return (
    <div className="grid gap-4">
      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute top-3.5 left-4 size-6 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t({ bg: "Търси във всички фирми", en: "Search all suppliers" })}
          aria-label={t({ bg: "Търси във всички фирми", en: "Search all suppliers" })}
          className="min-h-13 w-full rounded-2xl bg-surface pr-4 pl-13 text-base shadow-sm placeholder:text-muted"
        />
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
        <button
          type="button"
          aria-pressed={!supplier}
          onClick={() => changeDraft({ supplier: "" })}
          className={`${chip} pl-4! ${supplier ? "bg-surface" : "bg-foreground text-background"}`}
        >
          {t({ bg: "Всички", en: "All" })}
        </button>
        {kitchen.suppliers.map((item) => {
          const chosen = item.key === supplier?.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={chosen}
              onClick={() => {
                setQuery("");
                changeDraft({ supplier: item.key });
              }}
              className={`${chip} ${chosen ? "bg-foreground text-background" : "bg-surface"}`}
            >
              <SupplierTile name={item.name} small />
              {item.name}
              {counts.get(item.key)! > 0 && (
                <span className="rounded-full bg-accent px-2 text-sm font-bold text-on-accent">{counts.get(item.key)}</span>
              )}
            </button>
          );
        })}
      </div>

      {supplier && (
        <button type="button" onClick={() => openSheet({ type: "supplier", id: supplier.id })} className="flex min-h-12 items-center gap-3 text-left">
          <SupplierTile name={supplier.name} />
          <span className="min-w-0 flex-1">
            <b className="block text-xl leading-tight break-words">{supplier.name}</b>
            <span className="text-sm text-muted">{t(statusText(supplier, shopStatus(supplier, kitchen.orders, now)))}</span>
          </span>
          <Icon name="right" className="size-4 text-muted" />
        </button>
      )}

      <div className="flex gap-2">
        <button type="button" className={`${soft} flex-auto gap-1.5! px-1! text-[15px]`} onClick={() => openSheet({ type: "product" })}>
          <Icon name="plus" />
          {t({ bg: "Продукт", en: "Product" })}
        </button>
        <button type="button" className={`${soft} flex-auto gap-1.5! px-1! text-[15px]`} onClick={() => openSheet({ type: "suppliers" })}>
          <Icon name="store" />
          {t({ bg: "Фирми", en: "Suppliers" })}
        </button>
        <button type="button" aria-expanded={writing} className={`${soft} flex-auto gap-1.5! px-1! text-[15px]`} onClick={() => setWriting(!writing)}>
          <Icon name="mic" />
          {t({ bg: "Диктувай", en: "Dictate" })}
        </button>
      </div>
      {writing && <WriteOrder supplier={supplier?.key ?? ""} onDone={(key) => supplier && changeDraft({ supplier: key })} />}

      {isNew && (
        <button
          type="button"
          className={soft}
          onClick={() => openSheet({ type: "product", name: entry.name, unit: entry.unit, qty: entry.qty })}
        >
          {supplier
            ? t({ bg: `Добави „${entry.name}“ към ${supplier.name}`, en: `Add “${entry.name}” to ${supplier.name}` })
            : t({ bg: `Добави „${entry.name}“ като нов продукт`, en: `Add “${entry.name}” as a new product` })}
        </button>
      )}
      {!search && last && !counts.get(last.supplier) && (
        <button type="button" className={soft} onClick={() => repeat(last)}>
          <Icon name="repeat" />
          {t({ bg: "Повтори заявката от", en: "Repeat the order from" })} {shortDate(last.made)}
        </button>
      )}

      <GroupFilter groups={groups} chosen={group} onChange={setChosenGroup} />

      <div onKeyDown={nextField} className="grid gap-4">
        {groups
          .filter(({ title }) => group === null || title === group)
          .map(({ title, families }) => (
            <section key={title} className={`${card} pb-1`}>
              <GroupHeading title={title} count={families.length} />
              {families.map((family) => (
                <ProductRow key={normalize(family[0].name)} family={family} />
              ))}
            </section>
          ))}
        {others.map(({ key, name, products }) => (
          <section key={key} className={`${card} pb-1`}>
            <h3 className="flex items-center gap-3 pb-2 text-lg font-bold">
              <SupplierTile name={name} />
              <span className="min-w-0 flex-1 break-words">{name}</span>
              <span className="text-sm font-medium text-muted">{products.length}</span>
            </h3>
            {products.map((product) => (
              <ProductRow key={product.id} family={[product]} />
            ))}
          </section>
        ))}
        {!search && !groups.length && (
          <p className={`${card} text-muted`}>
            {supplier
              ? t({ bg: `Още няма продукти от ${supplier.name}. Добави ги с „Продукт“.`, en: `No products from ${supplier.name} yet. Use “Product” to add them.` })
              : t({ bg: "Още няма продукти. Добави ги с „Продукт“.", en: "No products yet. Use “Product” to add them." })}
          </p>
        )}
      </div>

      <CartBar />
    </div>
  );
}

// `family` has all copies of the product in the list of all suppliers, and one copy in the list of a single supplier.
function ProductRow({ family }: { family: Family }) {
  const { t, lang } = useText();
  const { kitchen, openSheet } = useOrders();
  const { quantities, supplier } = useDraft();
  const all = !kitchen.supplier(supplier);
  const amount = (copy: CatalogProduct) => quantities[copy.supplier]?.[copy.id];
  // A new quantity goes to the first choice of supplier.
  const product = family.find(amount) ?? family[0];
  const qty = amount(product);
  const copies = kitchen.sameProduct(product.name);
  const price = kitchen.lastPrice(product);
  const elsewhere = copies
    .filter((other) => other.supplier !== product.supplier && amount(other))
    .map((other) => kitchen.supplier(other.supplier)?.name);

  function change(value: number | null) {
    if (!all) changeDraft({ supplier: product.supplier });
    setQuantity(product.supplier, product.id, value);
  }
  function moveTo(copy: CatalogProduct) {
    if (copy.id === product.id || !qty) return;
    setQuantity(product.supplier, product.id, null);
    setQuantity(copy.supplier, copy.id, qty);
  }
  const step = "grid size-10.5 place-items-center rounded-full text-2xl leading-none";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-line py-2.5">
      <div className="min-w-0">
        <button
          type="button"
          onClick={() => openSheet({ type: "product", id: product.id })}
          className="min-h-7 text-left leading-snug font-semibold break-words"
        >
          {product.name}
        </button>
        <p className="text-sm text-muted">
          {price && `${unitPrice(price.price)} / `}
          {unitName(product.unit, lang)}
          {elsewhere.length > 0 && (
            <span className="font-bold text-danger">
              , {t({ bg: "вече е в заявката към", en: "already in the order to" })} {elsewhere.join(", ")}
            </span>
          )}
        </p>
        {(all || copies.length > 1) && (
          <button type="button" onClick={() => openSheet({ type: "product", id: product.id })} className="flex min-h-8 items-center text-left">
            <SupplierLabels copies={copies} />
          </button>
        )}
      </div>
      <div className={`flex rounded-full p-1 ${qty ? "bg-accent-soft text-accent" : "bg-background text-muted"}`}>
        <button
          type="button"
          aria-label={`${t({ bg: "По-малко", en: "Less" })}: ${product.name}`}
          onClick={() => change(Math.max(0, round((qty ?? 0) - 1, 3)))}
          className={step}
        >
          −
        </button>
        <NumberInput
          value={qty}
          onChange={change}
          label={`${t({ bg: "Количество", en: "Quantity" })}: ${product.name}`}
          placeholder="0"
          className="w-12 bg-transparent text-center text-[17px] font-bold text-foreground placeholder:text-muted"
        />
        <button
          type="button"
          aria-label={`${t({ bg: "Повече", en: "More" })}: ${product.name}`}
          onClick={() => change(round((qty ?? 0) + 1, 3))}
          className={`${step} ${qty ? "bg-accent text-on-accent" : "bg-surface text-accent"}`}
        >
          +
        </button>
      </div>
      {all && !!qty && copies.length > 1 && (
        <div className="col-span-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">{t({ bg: "Поръчай от", en: "Order from" })}</span>
          {copies.map((copy) => (
            <button
              key={copy.id}
              type="button"
              aria-pressed={copy.id === product.id}
              onClick={() => moveTo(copy)}
              className={`min-h-11 rounded-full px-4 font-semibold ${copy.id === product.id ? "bg-accent text-on-accent" : "bg-background"}`}
            >
              {kitchen.supplier(copy.supplier)?.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type Cart = { supplier: Supplier; lines: { product: CatalogProduct; qty: number }[] };

// The unfinished orders, one for every supplier that has a quantity.
function useCarts(): Cart[] {
  const { kitchen } = useOrders();
  const { quantities } = useDraft();
  return kitchen.suppliers.flatMap((supplier) => {
    const lines = Object.entries(quantities[supplier.key] ?? {}).flatMap(([id, qty]) => {
      const product = kitchen.products.get(id as ProductId);
      return product ? [{ product, qty }] : [];
    });
    return lines.length ? [{ supplier, lines: lines.sort((a, b) => a.product.order - b.product.order) }] : [];
  });
}

const supplierCount = (count: number) => countText(count, { bg: "фирма", en: "supplier" }, { bg: "фирми", en: "suppliers" });

// Leaves room on the right for the round chat button on a phone.
function CartBar() {
  const { t } = useText();
  const { kitchen, openSheet } = useOrders();
  const carts = useCarts();
  if (!carts.length) return null;
  const lines = carts.flatMap((cart) => cart.lines);
  const total = lines.reduce((sum, { product, qty }) => sum + (kitchen.lastPrice(product)?.price ?? 0) * qty, 0);

  return (
    <div className="sticky bottom-4 z-[5] flex min-h-16 items-center gap-3 rounded-3xl bg-foreground p-2 pl-5 text-background shadow-xl max-lg:mr-20">
      <p className="min-w-0 flex-1 text-sm">
        <b className="block truncate text-base">{t(productCount(lines.length))}</b>
        {t(supplierCount(carts.length))}
        {total > 0 && `, ${t({ bg: "около", en: "about" })} ${money(total)}`}
      </p>
      <button type="button" className={primary} onClick={() => openSheet({ type: "cart" })}>
        {t({ bg: "Количка", en: "Cart" })}
      </button>
    </div>
  );
}

// One text for the whole order. The phone keyboard has a microphone for dictation.
function WriteOrder({ supplier, onDone }: { supplier: string; onDone: (supplier: string) => void }) {
  const { t } = useText();
  const { kitchen } = useOrders();
  const [text, setText] = useState("");
  const [result, setResult] = useState("");

  function find(name: string) {
    const wanted = normalize(name);
    // The first choice of supplier wins, then the one on the screen.
    const all = [...kitchen.products.values()].sort(
      (a, b) => byPriority(a, b) || Number(b.supplier === supplier) - Number(a.supplier === supplier),
    );
    const similar = all.filter((product) => normalize(product.name).startsWith(wanted));
    return all.find((product) => normalize(product.name) === wanted) ?? (new Set(similar.map((product) => normalize(product.name))).size === 1 ? similar[0] : undefined);
  }

  function distribute() {
    const unknown: string[] = [];
    const found: CatalogProduct[] = [];
    // A comma between digits is a decimal comma, not a separator.
    for (const part of text.split(/[\n;]+|,(?!\d)/).filter((item) => item.trim())) {
      const { name, qty } = parseEntry(part);
      const product = find(name);
      if (product && qty !== 0) {
        setQuantity(product.supplier, product.id, qty ?? 1);
        found.push(product);
      } else unknown.push(part.trim());
    }
    const names = [...new Set(found.map((product) => kitchen.supplier(product.supplier)?.name))].join(", ");
    setText(unknown.join("\n"));
    setResult(
      [
        found.length ? t({ bg: `Добавени ${found.length}: ${names}.`, en: `Added ${found.length}: ${names}.` }) : "",
        unknown.length ? t({ bg: "Останалите не ги намерих в списъка.", en: "The rest are not in the list." }) : "",
      ].join(" "),
    );
    if (found.length) onDone(found[0].supplier);
  }

  return (
    <div className={`${card} grid gap-3`}>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={3}
        maxLength={2000}
        aria-label={t({ bg: "Цялата заявка", en: "The whole order" })}
        placeholder={t({ bg: "домати 6 кг, лимони 2 кг, сметана 12 бр", en: "tomatoes 6 kg, lemons 2 kg" })}
        className={field}
      />
      <button type="button" className={primary} disabled={!text.trim()} onClick={distribute}>
        {t({ bg: "Разпредели по фирми", en: "Sort by supplier" })}
      </button>
      <p role="status" className="text-sm text-muted">
        {result || t({ bg: "Пиши или ползвай микрофона на клавиатурата.", en: "Type, or use the microphone on the keyboard." })}
      </p>
    </div>
  );
}

// The message is in Bulgarian because it goes to the supplier.
const GREETING = "Добър вечер моля за:";
const MAX_MESSAGE = 2000;

function orderText(order: Pick<OrderRow, "lines" | "note" | "text">) {
  if (order.text) return order.text;
  const lines = order.lines.map((line) => `${line.name} – ${quantity(line.qty)} ${line.unit}`).join("\n");
  return `${GREETING}\n\n${lines}${order.note ? `\n\n${order.note}` : ""}`;
}

const preview = "rounded-2xl bg-background p-4 break-words whitespace-pre-wrap select-text";

// One message for every supplier. Copying also saves the order and empties that part of the cart.
export function CartSheet({ onClose }: { onClose: () => void }) {
  const { t } = useText();
  const { kitchen, now, notify } = useOrders();
  const carts = useCarts();
  const [dates, setDates] = useState<Record<string, string>>({}); // by supplier, when changed by hand
  const { messages } = useDraft();
  const [done, setDone] = useState<{ key: string; name: string; text: string }[]>([]);
  const [saving, setSaving] = useState("");
  const [problem, setProblem] = useState("");

  const order = ({ supplier, lines }: Cart) => ({
    due: dates[supplier.key] || nextDelivery(supplier, now),
    note: "",
    lines: lines.map(({ product, qty }) => ({ product: product.id, name: product.name, unit: product.unit, qty })),
  });
  // A changed message is used only while the products are the same. Otherwise it would miss the new ones.
  const message = (cart: Cart) => {
    const base = orderText(order(cart));
    const changed = messages[cart.supplier.key];
    return { base, text: changed?.from === base ? changed.text : base, outdated: changed !== undefined && changed.from !== base };
  };
  const copyMessage = (copied: boolean) =>
    copied ? t({ bg: "Копирано. Постави го във Viber.", en: "Copied. Paste it in Viber." }) : t({ bg: "Не се копира. Маркирай текста.", en: "Not copied. Select the text." });

  async function send(cart: Cart) {
    const { supplier } = cart;
    const { base, text } = message(cart);
    setSaving(supplier.key);
    setProblem("");
    const copied = await copyText(text);
    // An item can hold 10 KB. A very long order is saved without the changed text.
    const fits = new Blob([JSON.stringify(order(cart)), text]).size < 9000;
    const saved = await kitchen.addOrder({ ...order(cart), ...(text !== base && fits ? { text } : {}), supplier: supplier.key, supplierName: supplier.name, made: day(now), status: "sent" });
    setSaving("");
    if (!saved) return setProblem(t({ bg: `Заявката към ${supplier.name} не се запази. Опитай пак.`, en: `The order to ${supplier.name} was not saved. Try again.` }));
    setDone((list) => [...list, { key: `${supplier.key}-${list.length}`, name: supplier.name, text }]);
    const without = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([key]) => key !== supplier.key));
    changeDraft((draft) => ({ quantities: without(draft.quantities), messages: without(draft.messages) }));
    notify(copyMessage(copied));
  }

  return (
    <Sheet title={t({ bg: "Количка", en: "Cart" })} onClose={onClose}>
      {carts.length > 0 ? (
        <p className="text-muted">
          {t({
            bg: "Можеш да пишеш направо в съобщението. Копирай го и го постави в групата на фирмата. Заявката се записва сама.",
            en: "You can type in the message. Copy it and paste it in the supplier's group. The order is saved too.",
          })}
        </p>
      ) : (
        <p className="font-semibold">{t({ bg: "Всички заявки са копирани и записани.", en: "All orders are copied and saved." })}</p>
      )}
      <Problem>{problem}</Problem>

      {carts.map((cart) => {
        const { key, name } = cart.supplier;
        const { base, text, outdated } = message(cart);
        const { due } = order(cart);
        const late = deliveryProblem(cart.supplier, due, now);
        return (
          <section key={key} aria-label={name} className="grid gap-3 border-t border-line pt-4">
            <div className="flex items-center gap-3">
              <SupplierTile name={name} />
              <h3 className="min-w-0 flex-1 text-lg font-bold break-words">{name}</h3>
              <button
                type="button"
                className="min-h-11 px-2 font-semibold text-accent"
                onClick={() => {
                  changeDraft({ tab: "order", supplier: key });
                  onClose();
                }}
              >
                {t({ bg: "Промени", en: "Edit" })}
              </button>
            </div>
            <Labelled label={t({ bg: "Доставка на (не се пише в съобщението)", en: "Delivery date (not in the message)" })}>
              <input
                type="date"
                value={due}
                aria-label={`${t({ bg: "Доставка", en: "Delivery" })}: ${name}`}
                onChange={(event) => setDates({ ...dates, [key]: event.target.value })}
                className={field}
              />
            </Labelled>
            {late && <p className="font-semibold text-danger">{t(late)}</p>}
            <textarea
              value={text}
              onChange={(event) => {
                const typed = event.target.value;
                changeDraft((draft) => ({ messages: { ...draft.messages, [key]: { text: typed, from: base } } }));
              }}
              maxLength={Math.max(MAX_MESSAGE, base.length)}
              aria-label={`${t({ bg: "Съобщение", en: "Message" })}: ${name}`}
              className={`${field} field-sizing-content min-h-40 leading-relaxed`}
            />
            {outdated && (
              <p className="text-sm text-muted">
                {t({ bg: "Продуктите са променени, затова съобщението е написано наново.", en: "The products changed, so the message is written again." })}
              </p>
            )}
            {text !== base && (
              <button
                type="button"
                className="min-h-11 justify-self-start font-semibold text-accent"
                onClick={() => changeDraft((draft) => ({ messages: { ...draft.messages, [key]: { text: base, from: base } } }))}
              >
                {t({ bg: "Върни готовия текст", en: "Restore the text" })}
              </button>
            )}
            <button type="button" className={primary} disabled={saving !== "" || !text.trim()} onClick={() => send(cart)}>
              {t({ bg: `Копирай за ${name}`, en: `Copy for ${name}` })}
            </button>
          </section>
        );
      })}

      {done.map(({ key, name, text }) => (
        <div key={key} className="flex items-center gap-3 border-t border-line pt-3">
          <SupplierTile name={name} />
          <p className="min-w-0 flex-1 font-semibold break-words">
            {name}
            <span className="block text-sm font-medium text-accent">{t({ bg: "копирана и записана", en: "copied and saved" })}</span>
          </p>
          <button type="button" className={soft} onClick={async () => notify(copyMessage(await copyText(text)))}>
            {t({ bg: "Копирай пак", en: "Copy again" })}
          </button>
        </div>
      ))}
      {carts.length > 0 && !saving && (
        <ConfirmButton
          onConfirm={() => {
            changeDraft({ quantities: {}, messages: {} });
            notify(t({ bg: "Количката е празна.", en: "The cart is empty." }));
            onClose();
          }}
        >
          {t({ bg: "Изпразни количката", en: "Empty the cart" })}
        </ConfirmButton>
      )}
      {!carts.length && (
        <button
          type="button"
          className={primary}
          onClick={() => {
            changeDraft({ tab: "today" });
            onClose();
          }}
        >
          {t({ bg: "Готово", en: "Done" })}
        </button>
      )}
    </Sheet>
  );
}

export function SavedOrderSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useText();
  const { kitchen, notify } = useOrders();
  const { invoice } = useDraft();
  const order = kitchen.orders.find((item) => item.id === id);
  if (!order) return null;

  return (
    <Sheet title={order.supplierName} onClose={onClose}>
      <p className={preview}>{orderText(order)}</p>
      <button
        type="button"
        className={primary}
        onClick={() => {
          if (invoice) notify(t({ bg: "Първо довърши започнатата фактура.", en: "Finish the open invoice first." }));
          changeDraft({ tab: "invoice", ...(invoice ? {} : { invoice: draftFromOrder(order) }) });
          onClose();
        }}
      >
        <Icon name="receipt" />
        {t({ bg: "Дойде, въведи фактурата", en: "Delivered, enter the invoice" })}
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={soft}
          onClick={async () => {
            if (await copyText(orderText(order))) {
              notify(t({ bg: "Копирано.", en: "Copied." }));
              onClose();
            }
          }}
        >
          {t({ bg: "Копирай", en: "Copy" })}
        </button>
        <button
          type="button"
          className={soft}
          onClick={async () => {
            if (await kitchen.updateOrder(id, { status: "received" })) onClose();
          }}
        >
          {t({ bg: "Дойде без фактура", en: "No invoice" })}
        </button>
      </div>
      <ConfirmButton
        onConfirm={async () => {
          if (await kitchen.removeOrder(id)) onClose();
        }}
      >
        {t({ bg: "Изтрий заявката", en: "Delete the order" })}
      </ConfirmButton>
    </Sheet>
  );
}

export function draftFromOrder(order: Order) {
  return {
    supplier: order.supplier,
    number: "",
    date: day(new Date()),
    order: order.id,
    lines: order.lines.map((line) => ({ ...line, got: line.qty, price: null })),
  };
}
