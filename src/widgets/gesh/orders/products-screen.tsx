"use client";

import { useState } from "react";
import { useText } from "@/lib/i18n";
import { useOrders } from "./context";
import { day, normalize, percent, unitName, unitPrice } from "./format";
import { GroupFilter, GroupHeading, groupProducts } from "./groups";
import { Icon } from "./icons";
import { invoicesCsv } from "./invoice-math";
import { SupplierLabels } from "./priority";
import { card, field, listRow, soft } from "./ui";

export function ProductsScreen() {
  const { t, lang } = useText();
  const { kitchen, now, openSheet } = useOrders();
  const [query, setQuery] = useState("");
  const [supplier, setSupplier] = useState("");
  const [chosenGroup, setChosenGroup] = useState<string | null>(null);

  const search = normalize(query);
  const groups = groupProducts(kitchen, supplier, (product) => normalize(product.name).includes(search));
  const group = groups.some(({ title }) => title === chosenGroup) ? chosenGroup : null;

  function download() {
    const url = URL.createObjectURL(new Blob([invoicesCsv(kitchen.invoices)], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `invoices-${day(now)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t({ bg: "Търси продукт", en: "Search products" })}
          aria-label={t({ bg: "Търси продукт", en: "Search products" })}
          className={`${field} bg-surface`}
        />
        <select
          value={supplier}
          onChange={(event) => setSupplier(event.target.value)}
          aria-label={t({ bg: "Фирма", en: "Supplier" })}
          className={`${field} bg-surface`}
        >
          <option value="">{t({ bg: "Всички фирми", en: "All suppliers" })}</option>
          {kitchen.suppliers.map((item) => (
            <option key={item.key} value={item.key}>
              {item.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${soft} flex-1`} onClick={() => openSheet({ type: "product" })}>
          <Icon name="plus" />
          {t({ bg: "Продукт", en: "Product" })}
        </button>
        <button type="button" className={`${soft} flex-1`} onClick={() => openSheet({ type: "suppliers" })}>
          <Icon name="store" />
          {t({ bg: "Фирми", en: "Suppliers" })}
        </button>
        <button type="button" className={`${soft} flex-1`} onClick={() => openSheet({ type: "import" })}>
          <Icon name="order" />
          {t({ bg: "Списък", en: "List" })}
        </button>
        {kitchen.invoices.length > 0 && (
          <button type="button" className={`${soft} flex-1`} onClick={download}>
            <Icon name="down" />
            {t({ bg: "Таблица", en: "Table" })}
          </button>
        )}
      </div>

      <GroupFilter groups={groups} chosen={group} onChange={setChosenGroup} />
      {groups
        .filter(({ title }) => group === null || title === group)
        .map(({ title, families }) => (
          <section key={title} className={`${card} pb-1`}>
            <GroupHeading title={title} count={families.length} />
            {families.map(([product]) => {
              const history = kitchen.history(product.id).filter((point) => point.unit === product.unit);
              const price = history.at(-1);
              const before = history.at(-2);
              const change = price && before ? price.price / before.price - 1 : 0;
              return (
                <button key={product.id} type="button" onClick={() => openSheet({ type: "product", id: product.id })} className={listRow}>
                  <span className="min-w-0 flex-1">
                    <b className="block pb-1 break-words">{product.name}</b>
                    <SupplierLabels copies={kitchen.sameProduct(product.name)} />
                  </span>
                  <span className="text-right text-sm text-muted">
                    {price ? (
                      <>
                        <b className="block text-base whitespace-nowrap text-foreground">{unitPrice(price.price)}</b>
                        {t({ bg: "за", en: "per" })} {unitName(product.unit, lang)}
                        {Math.abs(change) > 0.005 && (
                          <span className={change > 0 ? "font-bold text-danger" : ""}>
                            {" "}
                            {change > 0 ? "+" : "−"}
                            {percent(change)}
                          </span>
                        )}
                      </>
                    ) : (
                      t({ bg: "без цена", en: "no price" })
                    )}
                  </span>
                </button>
              );
            })}
          </section>
        ))}
      {!groups.length && <p className={`${card} text-muted`}>{t({ bg: "Няма такива продукти.", en: "No such products." })}</p>}
    </div>
  );
}
