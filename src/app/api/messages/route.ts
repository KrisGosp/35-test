import { asc, count, desc, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { messages } from "@/lib/db/schema";

const LATEST = 50;
const MAX_NEW = 200;
const MAX_PER_MINUTE = 30;

const afterSchema = z.coerce.number().int().nonnegative();

const messageSchema = z.object({
  author: z.string().trim().min(1).max(30),
  body: z.string().trim().min(1).max(1000),
});

export async function GET(request: Request) {
  const after = new URL(request.url).searchParams.get("after");

  if (after === null) {
    const latest = await getDb().select().from(messages).orderBy(desc(messages.id)).limit(LATEST);
    return Response.json(latest.reverse());
  }

  const parsed = afterSchema.safeParse(after);
  if (!parsed.success) return Response.json({ error: "Invalid 'after'" }, { status: 400 });

  const newer = await getDb()
    .select()
    .from(messages)
    .where(gt(messages.id, parsed.data))
    .orderBy(asc(messages.id))
    .limit(MAX_NEW);
  return Response.json(newer);
}

export async function POST(request: Request) {
  const parsed = messageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid message" }, { status: 400 });

  const db = getDb();
  const [recent] = await db
    .select({ total: count() })
    .from(messages)
    .where(gt(messages.createdAt, sql`now() - interval '1 minute'`));
  if (recent.total >= MAX_PER_MINUTE) {
    return Response.json({ error: "Too many messages" }, { status: 429 });
  }

  const [saved] = await db.insert(messages).values(parsed.data).returning();
  return Response.json(saved, { status: 201 });
}
