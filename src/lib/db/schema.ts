import { bigint, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const messages = pgTable("messages", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  author: text("author").notNull(), // 1-30 characters
  body: text("body").notNull(), // 1-1000 characters
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
