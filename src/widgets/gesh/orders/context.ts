"use client";

// What every screen and sheet of this widget needs.
import { createContext, useContext } from "react";
import type { ProductId } from "./types";
import type { Kitchen } from "./use-kitchen";

export type SheetState =
  | { type: "suppliers" }
  | { type: "supplier"; id?: string }
  | { type: "product"; id?: ProductId; name?: string; unit?: string; qty?: number | null }
  | { type: "import" }
  | { type: "send"; supplier: string }
  | { type: "order"; id: string }
  | { type: "invoice"; id: string };

export type OrdersContextValue = {
  kitchen: Kitchen;
  now: Date;
  openSheet: (sheet: SheetState | null) => void;
  notify: (message: string) => void;
};

export const OrdersContext = createContext<OrdersContextValue | null>(null);

export function useOrders() {
  const value = useContext(OrdersContext);
  if (!value) throw new Error("useOrders needs OrdersContext");
  return value;
}
