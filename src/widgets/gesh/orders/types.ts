// What the widget saves. Every row is one item in the shared widget storage
// (at most 10 KB each), and `kind` says which of the four shapes it has.
import type { Text } from "@/widgets/types";

export type ProductId = `p:${string}`;

export type Product = {
  name: string;
  unit: string;
  group: string;
  order: number; // position in the list
  priority?: number; // 1, 2 or 3 when several suppliers sell it; missing means not chosen
  price?: number; // typed by hand; prices from invoices are not copied here
  priceDate?: string;
};

// "1" is Monday, "7" is Sunday. null: closed. ["", ""]: open, hours not known.
export type Hours = Record<string, [string, string] | null>;

// One date that is different from the usual week.
export type Holiday = {
  closed?: boolean;
  until?: string; // orders until this time
  ordersOnly?: boolean; // takes orders but does not deliver
  note?: string;
};

export type SupplierRow = {
  kind: "supplier";
  key: string;
  name: string;
  order: number;
  hours?: Hours;
  holidays?: Record<string, Holiday>; // by date
  lead?: number; // minutes before closing when the reminder starts
  remind?: boolean;
  skip?: string; // the day marked as "nothing needed today"
};

// Products of one supplier, about 40 per row. Each product is its own top-level
// field, because PATCH merges top-level fields: two people can edit two products
// at the same time. null means the product was removed.
export type CatalogRow = {
  kind: "catalog";
  supplier: string;
  [id: ProductId]: Product | null;
};

export type OrderLine = { product: ProductId; name: string; unit: string; qty: number };

export type OrderRow = {
  kind: "order";
  supplier: string;
  supplierName: string;
  due: string;
  made: string;
  note: string;
  text?: string; // the message, when it was changed by hand
  status: "sent" | "received";
  lines: OrderLine[];
};

export type InvoiceLine = {
  product: ProductId | "";
  name: string;
  unit: string;
  qty: number | null; // on the invoice
  got: number | null; // really delivered
  price: number | null; // per unit, without VAT
  // Only while a scanned invoice is being checked. These are not saved.
  printed?: string; // the name on the paper
  packs?: number | null; // packages to be seen, for goods sold by weight
  service?: boolean; // transport and similar, not goods
  noPrice?: boolean; // the document has no price for this line
  check?: { state: "ok" | "no" | "weigh"; why: Text; byHand?: boolean };
};

export type InvoiceRow = {
  kind: "invoice";
  supplier: string;
  supplierName: string;
  number: string;
  date: string;
  order: string; // id of the order, or ""
  lines: InvoiceLine[];
};

export type Row = SupplierRow | CatalogRow | OrderRow | InvoiceRow;

export type Supplier = Omit<SupplierRow, "kind"> & { id: string };
export type CatalogProduct = Product & { id: ProductId; supplier: string };
export type Order = Omit<OrderRow, "kind"> & { id: string };
export type Invoice = Omit<InvoiceRow, "kind"> & { id: string };
export type PricePoint = { date: string; price: number; unit: string; invoice: string };

export type Tab = "today" | "order" | "invoice" | "products";
