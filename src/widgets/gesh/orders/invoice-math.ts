// Comparing an invoice with the last prices and with the order.
import type { Text } from "@/widgets/types";
import { inputNumber, money, percent, quantity, round, shortDate, unitPrice } from "./format";
import type { Invoice, InvoiceLine, Order, PricePoint } from "./types";

// The last known price before this invoice, in the same unit.
export function previousPrice(history: PricePoint[], invoice: string, date: string, unit: string) {
  const own = history.findIndex((point) => point.invoice === invoice);
  const before = own >= 0 ? history.slice(0, own) : history.filter((point) => point.date <= date);
  return before.filter((point) => point.unit === unit).at(-1);
}

export const lineTotal = (line: InvoiceLine) => (line.qty ?? 0) * (line.price ?? 0);
export const lineMissing = (line: InvoiceLine) =>
  line.qty != null && line.got != null && line.got < line.qty ? round(line.qty - line.got, 3) : 0;
export const lineIncrease = (line: InvoiceLine, before: PricePoint | undefined) =>
  before && line.price != null ? (line.price - before.price) * (line.got ?? line.qty ?? 0) : 0;

export const invoiceTotal = (invoice: Pick<Invoice, "lines">) =>
  invoice.lines.reduce((sum, line) => sum + lineTotal(line), 0);
export const invoiceMissing = (invoice: Pick<Invoice, "lines">) =>
  invoice.lines.reduce((sum, line) => sum + lineMissing(line) * (line.price ?? 0), 0);

export type Note = { text: Text; level: "bad" | "good" };

export function checkLine(line: InvoiceLine, history: PricePoint[], invoice: string, date: string, order?: Order): Note[] {
  const notes: Note[] = [];
  const bad = (bg: string, en: string) => notes.push({ text: { bg, en }, level: "bad" });

  if (line.qty == null || (line.price == null && !line.noPrice)) bad("Попълни количество и цена.", "Fill in the quantity and the price.");

  const before = previousPrice(history, invoice, date, line.unit);
  if (before && before.price > 0 && line.price != null) {
    const change = line.price / before.price - 1;
    if (Math.abs(change) > 0.005) {
      const was = `${unitPrice(before.price)} (${shortDate(before.date)})`;
      notes.push(
        change > 0
          ? { level: "bad", text: { bg: `Поскъпнало с ${percent(change)}, беше ${was}`, en: `Up ${percent(change)}, was ${was}` } }
          : { level: "good", text: { bg: `Поевтиняло с ${percent(change)}, беше ${was}`, en: `Down ${percent(change)}, was ${was}` } },
      );
    }
  }

  const missing = lineMissing(line);
  if (missing) {
    const cost = line.price != null ? ` (${money(missing * line.price)})` : "";
    bad(`Липсват ${quantity(missing)}${cost}`, `Missing ${quantity(missing)}${cost}`);
  }

  if (order) {
    const ordered = order.lines.find((item) => item.product === line.product);
    if (!ordered) bad("Няма го в заявката", "Not in the order");
    else if (ordered.unit === line.unit && line.qty != null) {
      // Weighed goods are rarely exact, so 5% is allowed.
      const allowed = line.unit === "кг" ? ordered.qty * 0.05 : 0;
      if (Math.abs(line.qty - ordered.qty) > allowed + 1e-9) {
        bad(
          `Поръчани ${quantity(ordered.qty)}, фактурирани ${quantity(line.qty)}`,
          `Ordered ${quantity(ordered.qty)}, invoiced ${quantity(line.qty)}`,
        );
      }
    }
  }
  return notes;
}

// A ready message to the supplier, in Bulgarian because the suppliers are.
export function complaint(invoice: Invoice, history: (line: InvoiceLine) => PricePoint[]) {
  const lines: string[] = [];
  for (const line of invoice.lines) {
    if (lineMissing(line)) {
      lines.push(`${line.name}: фактурирани ${quantity(line.qty!)} ${line.unit}, получени ${quantity(line.got!)} ${line.unit}`);
    }
    const before = previousPrice(history(line), invoice.id, invoice.date, line.unit);
    if (before && line.price != null && line.price > before.price * 1.005) {
      lines.push(`${line.name}: цена ${unitPrice(line.price)}, предишна ${unitPrice(before.price)}`);
    }
  }
  if (!lines.length) return "";
  const number = invoice.number ? ` № ${invoice.number}` : "";
  return `Здравейте,\nпо фактура${number} от ${shortDate(invoice.date)}${invoice.date.slice(0, 4)} имаме разлики:\n\n${lines
    .map((line) => `– ${line}`)
    .join("\n")}\n\nМоля да проверите и да ни върнете отговор.`;
}

export function invoicesCsv(invoices: Invoice[]) {
  // A leading = + - @ would run as a formula in Excel.
  const cell = (value: string) => `"${(/^[=+\-@]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;
  const rows = [["Дата", "Фирма", "Фактура", "Продукт", "Фактурирано", "Дошло", "Мярка", "Цена без ДДС"]];
  for (const invoice of invoices) {
    for (const line of invoice.lines) {
      rows.push([
        invoice.date, invoice.supplierName, invoice.number, line.name,
        inputNumber(line.qty), inputNumber(line.got), line.unit, inputNumber(line.price),
      ]);
    }
  }
  return `\ufeff${rows.map((row) => row.map(cell).join(";")).join("\r\n")}`;
}
