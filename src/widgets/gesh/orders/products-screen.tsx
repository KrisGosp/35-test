"use client";

import { useState } from "react";
import { useText } from "@/lib/i18n";
import { useOrders } from "./context";
import { day, normalize, percent, unitName, unitPrice } from "./format";
import { GroupTile, Icon } from "./icons";
import { invoicesCsv } from "./invoice-math";
import { CHOICES } from "./priority";
import { card, field, listRow, soft } from "./ui";

export function ProductsScreen() {
  const { t, lang } = useText();
  const { kitchen, now, openSheet } = useOrders();
  const [query, setQuery] = useState("");
  const [supplier, setSupplier] = useState("");

  const search = normalize(query);
  const products = [...kitchen.products.values()]
    .filter((product) => (!supplier || product.supplier === supplier) && normalize(product.name).includes(search))
    .sort((a, b) => a.name.localeCompare(b.name, "bg"));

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

      <div className={`${card} py-1`}>
        {products.map((product) => {
          const history = kitchen.history(product.id).filter((point) => point.unit === product.unit);
          const price = history.at(-1);
          const before = history.at(-2);
          const change = price && before ? price.price / before.price - 1 : 0;
          const copies = product.priority ? kitchen.sameProduct(product.name) : [];
          const choice = copies.length > 1 ? CHOICES[copies.findIndex((copy) => copy.id === product.id)] : undefined;
          return (
            <button key={product.id} type="button" onClick={() => openSheet({ type: "product", id: product.id })} className={listRow}>
              <GroupTile group={product.group} />
              <span className="min-w-0 flex-1">
                <b className="block break-words">{product.name}</b>
                <span className="text-sm text-muted">
                  {kitchen.supplier(product.supplier)?.name}
                  {choice && `, ${t(choice).toLowerCase()}`}
                </span>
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
        {!products.length && <p className="py-4 text-muted">{t({ bg: "Няма такива продукти.", en: "No such products." })}</p>}
      </div>
    </div>
  );
}
