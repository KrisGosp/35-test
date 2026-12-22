import { asc, count, eq, gt, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { widgetItems } from "@/lib/db/schema";
import { fail, parseData, parseWidget } from "@/lib/item-request";

const MAX_PER_MINUTE = 60;

export async function GET(_request: Request, { params }: RouteContext<"/api/items/[widget]">) {
  const widget = parseWidget((await params).widget);
  if (!widget) return fail(404, "Unknown widget");

  const items = await getDb()
    .select()
    .from(widgetItems)
    .where(eq(widgetItems.widget, widget))
    .orderBy(asc(widgetItems.createdAt));
  return Response.json(items);
}

export async function POST(request: Request, { params }: RouteContext<"/api/items/[widget]">) {
  const widget = parseWidget((await params).widget);
  if (!widget) return fail(404, "Unknown widget");

  const data = await parseData(request);
  if (!data) return fail(400, "Invalid data");

  const db = getDb();
  const [recent] = await db
    .select({ total: count() })
    .from(widgetItems)
    .where(gt(widgetItems.createdAt, sql`now() - interval '1 minute'`));
  if (recent.total >= MAX_PER_MINUTE) return fail(429, "Too many items");

  const [saved] = await db.insert(widgetItems).values({ widget, data }).returning();
  return Response.json(saved, { status: 201 });
}
