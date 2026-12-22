import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { widgetItems } from "@/lib/db/schema";
import { fail, isTooLarge, parseData, parseWidget } from "@/lib/item-request";

type Context = RouteContext<"/api/items/[widget]/[id]">;

// Matches both the id and the widget, so one widget cannot change another's items.
async function findItem(params: Context["params"]) {
  const { widget: param, id } = await params;
  const widget = parseWidget(param);
  if (!widget || !z.uuid().safeParse(id).success) return undefined;
  return and(eq(widgetItems.id, id), eq(widgetItems.widget, widget));
}

export async function PATCH(request: Request, { params }: Context) {
  const match = await findItem(params);
  if (!match) return fail(404, "Item not found");

  const data = await parseData(request);
  if (!data) return fail(400, "Invalid data");

  const db = getDb();
  const [existing] = await db.select().from(widgetItems).where(match);
  if (!existing) return fail(404, "Item not found");
  if (isTooLarge({ ...existing.data, ...data })) return fail(400, "Invalid data");

  // Merged by the database, so two people editing at once do not undo each other.
  const [saved] = await db
    .update(widgetItems)
    .set({ data: sql`${widgetItems.data} || ${JSON.stringify(data)}::jsonb` })
    .where(match)
    .returning();
  return saved ? Response.json(saved) : fail(404, "Item not found");
}

export async function DELETE(_request: Request, { params }: Context) {
  const match = await findItem(params);
  if (!match) return fail(404, "Item not found");

  const [deleted] = await getDb()
    .delete(widgetItems)
    .where(match)
    .returning({ id: widgetItems.id });
  return deleted ? Response.json(deleted) : fail(404, "Item not found");
}
