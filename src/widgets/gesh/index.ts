import type { Widget } from "../types";
import { Orders } from "./orders";
import { PrepList } from "./prep-list";

export const geshWidgets: Widget[] = [
  {
    slug: "prep-list",
    name: { bg: "Списък за подготовка", en: "Prep list" },
    description: {
      bg: "Какво трябва да се приготви преди смяната",
      en: "What needs to be prepared before service",
    },
    Component: PrepList,
  },
  {
    slug: "orders",
    name: { bg: "Заявки и фактури", en: "Orders and invoices" },
    description: {
      bg: "Заявки към фирмите, проверка на фактури и история на цените",
      en: "Orders to suppliers, invoice checks and price history",
    },
    Component: Orders,
  },
];
