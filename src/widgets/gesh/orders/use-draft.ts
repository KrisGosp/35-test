"use client";

// Unfinished work, kept on this device so that closing the page does not lose it.
import { useSyncExternalStore } from "react";
import type { InvoiceLine, ProductId, Tab } from "./types";

export type InvoiceDraft = {
  id?: string; // set when a saved invoice is being corrected
  supplier: string;
  number: string;
  date: string;
  order: string;
  lines: InvoiceLine[];
  newSupplier?: string; // name from a scanned invoice that is not in the list
  view?: "goods"; // the short list for checking the delivery
  extra?: string[]; // goods seen in the photos but not on the invoice
};

export type Draft = {
  tab: Tab;
  supplier: string; // "" shows the products of all suppliers
  quantities: Record<string, Record<ProductId, number>>; // by supplier
  messages: Record<string, { text: string; from: string }>; // by supplier: the changed message and the one it came from
  invoice: InvoiceDraft | null;
};

const KEY = "gesh.orders";
const EMPTY: Draft = { tab: "today", supplier: "", quantities: {}, messages: {}, invoice: null };
const listeners = new Set<() => void>();
let current: Draft | undefined;

function read(): Draft {
  if (!current) {
    try {
      current = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
    } catch {
      current = EMPTY;
    }
  }
  return current!;
}

export function changeDraft(change: Partial<Draft> | ((draft: Draft) => Partial<Draft>)) {
  const draft = read();
  current = { ...draft, ...(typeof change === "function" ? change(draft) : change) };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Private mode or a full disk: the draft still works until the page closes.
  }
  listeners.forEach((listener) => listener());
}

export function setQuantity(supplier: string, product: ProductId, qty: number | null) {
  changeDraft(({ quantities }) => {
    const next = { ...quantities[supplier] };
    if (qty) next[product] = qty;
    else delete next[product];
    return { quantities: { ...quantities, [supplier]: next } };
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useDraft() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
