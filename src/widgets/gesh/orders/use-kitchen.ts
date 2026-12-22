"use client";

import { useMemo } from "react";
import { useWidgetItems } from "@/lib/use-widget-items";
import { newKey, newProductId, normalize } from "./format";
import type {
  CatalogProduct, CatalogRow, Invoice, InvoiceRow, Order, OrderRow, PricePoint, Product, ProductId, Row, Supplier, SupplierRow,
} from "./types";

const PRODUCTS_PER_ROW = 40; // keeps a row under the 10 KB limit

export type ProductChange = { supplier: string; id?: ProductId; product: Product | null };

export const byPriority = (a: Product, b: Product) => (a.priority || 9) - (b.priority || 9);

const isProductId = (key: string): key is ProductId => key.startsWith("p:");

// Everything the widget reads and writes, on top of the shared storage hook.
export function useKitchen() {
  const { items, add, update, remove, loading, error } = useWidgetItems<Row>("gesh/orders");

  const data = useMemo(() => {
    const suppliers: Supplier[] = [];
    const orders: Order[] = [];
    const invoices: Invoice[] = [];
    const catalog: { id: string; row: CatalogRow }[] = [];
    // The site is open, so a row can hold anything. Rows with a wrong shape are skipped.
    for (const { id, data: row } of items) {
      if (row.kind === "supplier" && typeof row.name === "string" && row.key) suppliers.push({ ...row, id });
      else if (row.kind === "catalog") catalog.push({ id, row });
      else if (row.kind === "order" && Array.isArray(row.lines)) orders.push({ ...row, id });
      else if (row.kind === "invoice" && Array.isArray(row.lines)) invoices.push({ ...row, id });
    }
    suppliers.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "bg"));
    orders.reverse(); // newest first; the storage returns oldest first

    const known = new Set(suppliers.map((supplier) => supplier.key));
    const products = new Map<ProductId, CatalogProduct>();
    for (const { row } of catalog) {
      if (!known.has(row.supplier)) continue;
      for (const [id, product] of Object.entries(row)) {
        if (isProductId(id) && product && typeof product === "object") {
          products.set(id, { ...(product as Product), id, supplier: row.supplier });
        }
      }
    }

    // The same product can be sold by more than one supplier. The first choice comes first.
    const place = new Map(suppliers.map((supplier, index) => [supplier.key, index]));
    const families = new Map<string, CatalogProduct[]>();
    for (const product of products.values()) {
      const name = normalize(product.name);
      const family = families.get(name);
      if (family) family.push(product);
      else families.set(name, [product]);
    }
    for (const family of families.values()) {
      family.sort((a, b) => byPriority(a, b) || place.get(a.supplier)! - place.get(b.supplier)!);
    }

    // Price history comes from the invoices, so deleting an invoice also removes its prices.
    const prices = new Map<string, PricePoint[]>();
    const addPrice = (id: string, point: PricePoint) => prices.set(id, [...(prices.get(id) ?? []), point]);
    for (const invoice of invoices) {
      for (const line of invoice.lines) {
        if (line.product && line.price) {
          addPrice(line.product, { date: invoice.date, price: line.price, unit: line.unit, invoice: invoice.id });
        }
      }
    }
    for (const product of products.values()) {
      if (product.price && product.priceDate) {
        addPrice(product.id, { date: product.priceDate, price: product.price, unit: product.unit, invoice: "" });
      }
    }
    for (const points of prices.values()) points.sort((a, b) => a.date.localeCompare(b.date)); // keeps the saving order within a day
    invoices.sort((a, b) => b.date.localeCompare(a.date));

    return { suppliers, orders, invoices, catalog, products, families, prices };
  }, [items]);

  const { suppliers, products, families, catalog, prices } = data;
  const all = (saves: Promise<boolean>[]) => Promise.all(saves).then((results) => results.every(Boolean));

  async function saveProducts(changes: ProductChange[]) {
    const patches = new Map<string, Record<ProductId, Product | null>>();
    const fresh: CatalogRow[] = [];
    const size = (row: object) => Object.keys(row).filter(isProductId).length;

    for (const { supplier, id = newProductId(), product } of changes) {
      const home = catalog.find(({ row }) => id in row);
      const room =
        home ?? catalog.find(({ id: rowId, row }) => row.supplier === supplier && size({ ...row, ...patches.get(rowId) }) < PRODUCTS_PER_ROW);
      if (room) patches.set(room.id, { ...patches.get(room.id), [id]: product });
      else if (product) {
        let row = fresh.find((candidate) => candidate.supplier === supplier && size(candidate) < PRODUCTS_PER_ROW);
        if (!row) fresh.push((row = { kind: "catalog", supplier }));
        row[id] = product;
      }
    }
    return all([...[...patches].map(([id, patch]) => update(id, patch as Partial<Row>)), ...fresh.map((row) => add(row))]);
  }

  // Returns the key of the new supplier, or undefined when it was not saved.
  async function addSupplier(supplier: Partial<Omit<SupplierRow, "kind" | "key">> & { name: string }) {
    const key = newKey();
    const order = Math.max(0, ...suppliers.map((item) => item.order)) + 1;
    return (await add({ kind: "supplier", order, ...supplier, key })) ? key : undefined;
  }

  return {
    ...data,
    loading,
    error,
    saveProducts,
    addSupplier,
    supplier: (key: string) => suppliers.find((item) => item.key === key),
    productsOf: (key: string) =>
      [...products.values()]
        .filter((product) => product.supplier === key)
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "bg")),
    sameProduct: (name: string) => families.get(normalize(name)) ?? [],
    history: (id: string) => prices.get(id) ?? [],
    lastPrice: (product: CatalogProduct) => prices.get(product.id)?.filter((point) => point.unit === product.unit).at(-1),
    updateSupplier: (id: string, change: Partial<SupplierRow>) => update(id, change),
    removeSupplier: (supplier: Supplier) =>
      all([...catalog.filter(({ row }) => row.supplier === supplier.key).map(({ id }) => remove(id)), remove(supplier.id)]),
    addOrder: (order: Omit<OrderRow, "kind">) => add({ kind: "order", ...order }),
    updateOrder: (id: string, change: Partial<OrderRow>) => update(id, change),
    removeOrder: (id: string) => remove(id),
    saveInvoice: (invoice: Omit<InvoiceRow, "kind">, id?: string) =>
      id ? update(id, invoice) : add({ kind: "invoice", ...invoice }),
    removeInvoice: (id: string) => remove(id),
  };
}

export type Kitchen = ReturnType<typeof useKitchen>;
