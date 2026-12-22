import { bigint, customType, index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Read with encode() and written with decode(), as base64 text.
const bytea = customType<{ data: string }>({ dataType: () => "bytea" });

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

// Photos shared by all widgets. The browser shrinks them before the upload.
export const images = pgTable(
  "images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(), // 1-100 characters
    data: bytea("data").notNull(), // JPEG, up to 1.5 MB
    thumb: bytea("thumb").notNull(), // small JPEG for lists, up to 100 KB
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("images_created_at_idx").on(table.createdAt)],
);
