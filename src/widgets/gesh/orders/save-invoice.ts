"use client";

import { useState } from "react";
import { useText } from "@/lib/i18n";
import { useOrders } from "./context";
import { normalize } from "./format";
import type { Invoice } from "./types";
import { changeDraft, type InvoiceDraft } from "./use-draft";
import type { Kitchen } from "./use-kitchen";

const MAX_BYTES = 9.5 * 1024; // the storage takes 10 KB per invoice
export const NEW = "new"; // id of an invoice that is not saved yet

// Another supplier has its own products, so the lines are connected again by name.
export function withSupplier(draft: InvoiceDraft, supplier: string, kitchen: Kitchen): Partial<InvoiceDraft> {
  const own = kitchen.productsOf(supplier);
  return {
    supplier,
    order: "",
    lines: draft.lines.map((line) => ({
      ...line,
      product: own.find((item) => normalize(item.name) === normalize(line.name))?.id ?? "",
    })),
  };
}

export function useSaveInvoice(draft: InvoiceDraft, onSaved: (invoice: Invoice) => void) {
  const { t } = useText();
  const { kitchen } = useOrders();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  async function save() {
    const known = kitchen.supplier(draft.supplier);
    const newName = draft.newSupplier?.trim();
    if (!known && !newName) return setProblem(t({ bg: "Избери фирма.", en: "Choose a supplier." }));
    // Only what the invoice needs. The marks from the photo check are not saved.
    const lines = draft.lines
      .filter((line) => line.name.trim())
      .map(({ product, name, unit, qty, got, price }) => ({ product, name: name.trim(), unit, qty, got: got ?? qty, price }));
    if (!lines.length) return setProblem(t({ bg: "Добави поне един ред.", en: "Add at least one line." }));

    const { number, date, order } = draft;
    const invoice = { supplier: known?.key ?? "", supplierName: known?.name ?? newName!, number: number.trim(), date, order, lines };
    if (new TextEncoder().encode(JSON.stringify(invoice)).length > MAX_BYTES) {
      return setProblem(t({ bg: "Фактурата е твърде дълга. Раздели я на две.", en: "The invoice is too long. Split it in two." }));
    }

    setSaving(true);
    setProblem("");
    if (!known) {
      const key = await kitchen.addSupplier({ name: newName! });
      if (key) {
        invoice.supplier = key;
        // A second try after a failed save does not add the supplier again.
        changeDraft(({ invoice: current }) => ({ invoice: current && { ...current, supplier: key, newSupplier: undefined } }));
      }
    }
    let saved = invoice.supplier !== "" && (await kitchen.saveInvoice(invoice, draft.id));
    const sent = kitchen.orders.find((item) => item.id === order)?.status === "sent";
    if (saved && sent) saved = await kitchen.updateOrder(order, { status: "received" });
    setSaving(false);
    if (!saved) return setProblem(t({ bg: "Фактурата не се запази. Опитай пак.", en: "The invoice was not saved. Try again." }));
    onSaved({ ...invoice, id: draft.id ?? NEW });
    changeDraft({ invoice: null });
    window.scrollTo({ top: 0 });
  }

  return { save, saving, problem };
}
