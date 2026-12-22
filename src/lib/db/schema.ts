import { bigint, index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const messages = pgTable("messages", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  author: text("author").notNull(), // 1-30 characters
  body: text("body").notNull(), // 1-1000 characters
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// One generic table for all widgets, so a new widget needs no new tables.
export const widgetItems = pgTable(
  "widget_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    widget: text("widget").notNull(), // "gesh/prep-list"
    data: jsonb("data").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("widget_items_widget_created_at_idx").on(table.widget, table.createdAt)],
);
