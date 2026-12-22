"use client";

import { useState } from "react";
import { useText } from "@/lib/i18n";
import { useOrders } from "./context";
import { day, inputNumber, newProductId, normalize, parseNumber, shortDate, unitName, unitPrice, UNITS } from "./format";
import { SupplierTile } from "./icons";
import { closeGaps, PriorityPicker, type Priorities } from "./priority";
import type { ProductId } from "./types";
import { Bar, ConfirmButton, field, heading, Labelled, primary, Problem, Sheet, soft } from "./ui";
import { changeDraft, setQuantity, useDraft } from "./use-draft";
import type { ProductChange } from "./use-kitchen";

const NEW_GROUP = "+";

// A new product, or an existing one at all of its suppliers.
export function ProductSheet({ id, name: startName = "", unit: startUnit, qty, onClose }: {
  id?: ProductId;
  name?: string;
  unit?: string;
  qty?: number | null;
  onClose: () => void;
}) {
  const { t, lang } = useText();
  const { kitchen, now, notify } = useOrders();
  const draft = useDraft();
  const product = id && kitchen.products.get(id);
  const copies = product ? kitchen.sameProduct(product.name) : [];
  const history = product ? kitchen.history(product.id) : [];
  const groups = [...new Set([...kitchen.products.values()].map((item) => item.group).filter(Boolean))];

  const [name, setName] = useState(product ? product.name : startName);
  const [unit, setUnit] = useState((product ? product.unit : startUnit) ?? "кг");
  const [group, setGroup] = useState(product ? product.group : "");
  const [newGroup, setNewGroup] = useState("");
  const [price, setPrice] = useState("");
  const [chosen, setChosen] = useState<string[]>(() =>
    product ? copies.map((copy) => copy.supplier) : kitchen.supplier(draft.supplier) ? [draft.supplier] : [],
  );
  const [priorities, setPriorities] = useState<Priorities>(() =>
    closeGaps(Object.fromEntries(copies.flatMap((copy) => (copy.priority ? [[copy.supplier, copy.priority]] : [])))),
  );
  const [newSupplier, setNewSupplier] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  function toggleSupplier(key: string) {
    if (!chosen.includes(key)) return setChosen([...chosen, key]);
    setChosen(chosen.filter((item) => item !== key));
    setPriorities(closeGaps(Object.fromEntries(Object.entries(priorities).filter(([item]) => item !== key))));
  }

  async function addSupplier() {
    const wanted = newSupplier.trim();
    if (!wanted) return;
    const existing = kitchen.suppliers.find((item) => normalize(item.name) === normalize(wanted));
    const key = existing?.key ?? (await kitchen.addSupplier({ name: wanted }));
    if (!key) return setProblem(t({ bg: "Фирмата не се запази. Опитай пак.", en: "The supplier was not saved. Try again." }));
    setChosen((current) => [...new Set([...current, key])]);
    setNewSupplier("");
  }

  async function save() {
    const title = name.trim();
    if (!title) return setProblem(t({ bg: "Напиши име на продукта.", en: "Type the name of the product." }));
    if (!chosen.length) return setProblem(t({ bg: "Избери поне една фирма.", en: "Choose at least one supplier." }));
    const clash = kitchen.sameProduct(title).find((item) => chosen.includes(item.supplier) && !copies.some((copy) => copy.id === item.id));
    if (clash) {
      const where = kitchen.supplier(clash.supplier)?.name;
      return setProblem(t({ bg: `Вече го има при ${where}.`, en: `${where} already has it.` }));
    }

    const finalGroup = group === NEW_GROUP ? newGroup.trim() : group;
    const neighbours = [...kitchen.products.values()].filter((item) => item.group === finalGroup).map((item) => item.order);
    const order = product && product.group === finalGroup ? product.order : Math.max(0, ...neighbours) + 0.01;
    const typed = parseNumber(price);
    const priced = typed ? { price: typed, priceDate: day(now) } : {};
    const base = { name: title, unit, group: finalGroup, order };
    const ranked = (supplier: string) => (chosen.length > 1 && priorities[supplier] ? { priority: priorities[supplier] } : {});

    const removed = copies.filter((copy) => !chosen.includes(copy.supplier));
    const added = chosen.filter((key) => !copies.some((copy) => copy.supplier === key)).map((supplier) => ({ supplier, id: newProductId() }));
    const changes: ProductChange[] = [
      ...copies
        .filter((copy) => chosen.includes(copy.supplier))
        .map((copy) => {
          const { price: oldPrice, priceDate } = copy;
          const kept = oldPrice && priceDate ? { price: oldPrice, priceDate } : {};
          // The unit and the price belong to the product that was opened, not to its copies elsewhere.
          const own = copy.id === id ? { ...(unit === copy.unit ? kept : {}), ...priced } : { ...kept, unit: copy.unit };
          return { supplier: copy.supplier, id: copy.id, product: { ...base, ...ranked(copy.supplier), ...own } };
        }),
      ...removed.map((copy) => ({ supplier: copy.supplier, id: copy.id, product: null })),
      ...added.map(({ supplier, id: newId }) => ({ supplier, id: newId, product: { ...base, ...ranked(supplier), ...priced } })),
    ];

    setSaving(true);
    const saved = await kitchen.saveProducts(changes);
    setSaving(false);
    if (!saved) return setProblem(t({ bg: "Продуктът не се запази. Опитай пак.", en: "The product was not saved. Try again." }));

    // A quantity in an unfinished order moves together with the product.
    removed.forEach((copy, index) => {
      const amount = draft.quantities[copy.supplier]?.[copy.id];
      setQuantity(copy.supplier, copy.id, null);
      if (amount && added[index]) setQuantity(added[index].supplier, added[index].id, amount);
    });
    if (!product) {
      if (qty) setQuantity(added[0].supplier, added[0].id, qty);
      // The list of all suppliers stays open, and it has the new product too.
      if (kitchen.supplier(draft.supplier)) changeDraft({ supplier: added[0].supplier });
    }
    notify(product ? t({ bg: "Запазено.", en: "Saved." }) : t({ bg: "Продуктът е добавен.", en: "The product is added." }));
    onClose();
  }

  const topPrice = Math.max(...history.map((point) => point.price), 0.0001);

  return (
    <Sheet title={product ? product.name : t({ bg: "Нов продукт", en: "New product" })} onClose={onClose}>
      <Labelled label={t({ bg: "Име", en: "Name" })}>
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} className={field} />
      </Labelled>
      <div className="grid grid-cols-2 gap-3">
        <Labelled label={t({ bg: "Мярка", en: "Unit" })}>
          <select value={unit} onChange={(event) => setUnit(event.target.value)} className={field}>
            {UNITS.map((item) => (
              <option key={item} value={item}>
                {unitName(item, lang)}
              </option>
            ))}
          </select>
        </Labelled>
        <Labelled label={t({ bg: "Група", en: "Group" })}>
          <select value={group} onChange={(event) => setGroup(event.target.value)} className={field}>
            <option value="">{t({ bg: "Други", en: "Other" })}</option>
            {groups.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
            <option value={NEW_GROUP}>{t({ bg: "Нова група…", en: "New group…" })}</option>
          </select>
        </Labelled>
      </div>
      {group === NEW_GROUP && (
        <Labelled label={t({ bg: "Име на новата група", en: "Name of the new group" })}>
          <input value={newGroup} onChange={(event) => setNewGroup(event.target.value)} maxLength={40} className={field} />
        </Labelled>
      )}

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium text-muted">
          {t({ bg: "От коя фирма се поръчва? Може и повече от една.", en: "Who sells it? It can be more than one." })}
        </legend>
        <div className="flex flex-wrap gap-2">
          {kitchen.suppliers.map((item) => {
            const on = chosen.includes(item.key);
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggleSupplier(item.key)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full py-1.5 pr-4 pl-2 font-semibold ${on ? "bg-accent text-on-accent" : "bg-background"}`}
              >
                <SupplierTile name={item.name} small />
                {item.name}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <input
            value={newSupplier}
            onChange={(event) => setNewSupplier(event.target.value)}
            maxLength={60}
            aria-label={t({ bg: "Нова фирма", en: "New supplier" })}
            placeholder={t({ bg: "Нова фирма", en: "New supplier" })}
            className={field}
          />
          <button type="button" className={soft} disabled={!newSupplier.trim()} onClick={addSupplier}>
            {t({ bg: "Добави", en: "Add" })}
          </button>
        </div>
      </fieldset>
      {chosen.length > 1 && (
        <PriorityPicker
          suppliers={kitchen.suppliers.filter((item) => chosen.includes(item.key))}
          priorities={priorities}
          onChange={setPriorities}
        />
      )}

      <Labelled
        label={
          product
            ? `${t({ bg: "Нова цена при", en: "New price at" })} ${kitchen.supplier(product.supplier)?.name}, € ${t({ bg: "без ДДС", en: "without VAT" })}`
            : t({ bg: "Цена, € без ДДС (по желание)", en: "Price, € without VAT (optional)" })
        }
      >
        <input
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          inputMode="decimal"
          maxLength={9}
          placeholder={inputNumber(history.at(-1)?.price) || "0,00"}
          className={field}
        />
      </Labelled>

      {history.length > 0 && (
        <section>
          <h3 className={heading}>{t({ bg: "Цени досега", en: "Prices so far" })}</h3>
          {history
            .slice(-8)
            .reverse()
            .map((point, index) => (
              <Bar
                key={index}
                label={`${shortDate(point.date)}${point.date.slice(0, 4)}`}
                value={`${unitPrice(point.price)} / ${unitName(point.unit, lang)}`}
                share={point.price / topPrice}
              />
            ))}
        </section>
      )}

      <Problem>{problem}</Problem>
      <button type="button" className={primary} disabled={saving} onClick={save}>
        {product ? t({ bg: "Запази", en: "Save" }) : t({ bg: "Добави продукта", en: "Add the product" })}
      </button>
      {product && (
        <ConfirmButton
          ask={
            copies.length > 1
              ? t({ bg: `Маха се от ${copies.length} фирми. Натисни пак`, en: `Removes it from ${copies.length} suppliers. Tap again` })
              : undefined
          }
          onConfirm={async () => {
            const saved = await kitchen.saveProducts(copies.map((copy) => ({ supplier: copy.supplier, id: copy.id, product: null })));
            if (!saved) return;
            copies.forEach((copy) => setQuantity(copy.supplier, copy.id, null));
            onClose();
          }}
        >
          {t({ bg: "Изтрий продукта", en: "Delete the product" })}
        </ConfirmButton>
      )}
    </Sheet>
  );
}
