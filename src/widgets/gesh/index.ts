import type { Widget } from "../types";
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
];
