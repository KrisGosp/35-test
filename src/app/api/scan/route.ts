// Reads photos of invoices and goods with Claude. The key stays on the server.
// The site is open, so the number of scans is limited for everyone together.
// SCAN_PASSCODE is optional and also asks for a passcode.
import { createHash, timingSafeEqual } from "node:crypto";
import { and, count, eq, gt, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { widgetItems } from "@/lib/db/schema";
import { goodsRequest, goodsSchema, invoiceRequest, invoiceSchema } from "./prompts";

export const maxDuration = 60;

// The cheapest model that reads images. CLAUDE_MODEL changes it without new code.
const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";
const MAX_IMAGES = 8;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_WRONG_PER_MINUTE = 10;
const MAX_PER_MINUTE = 6;
const MAX_PER_DAY = 100;
const LOG = "gesh/scan-log"; // not in the registry, so the item routes cannot read or delete it

const short = z.string().max(200);
const contextSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("invoice"),
    suppliers: z.array(z.object({ key: short, name: short })).max(200),
    products: z.array(z.object({ id: short, name: short, unit: short, supplier: short })).max(1000),
  }),
  z.object({
    mode: z.literal("goods"),
    lines: z.array(z.object({ line: z.number().int(), name: short, known: short })).min(1).max(200),
  }),
]);

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

const hash = (value: string) => createHash("sha256").update(value).digest();

// Saves the scan and returns false when there were too many.
async function allowed() {
  const db = getDb();
  const [recent] = await db
    .select({
      day: count(),
      minute: sql<number>`count(*) filter (where ${widgetItems.createdAt} > now() - interval '1 minute')`.mapWith(Number),
    })
    .from(widgetItems)
    .where(and(eq(widgetItems.widget, LOG), gt(widgetItems.createdAt, sql`now() - interval '1 day'`)));
  if (recent.minute >= MAX_PER_MINUTE || recent.day >= MAX_PER_DAY) return false;
  await db.insert(widgetItems).values({ widget: LOG, data: {} });
  await db.delete(widgetItems).where(and(eq(widgetItems.widget, LOG), lt(widgetItems.createdAt, sql`now() - interval '2 days'`)));
  return true;
}

// Counted per server instance, which is enough to slow down guessing.
let wrong: number[] = [];

export function GET() {
  return Response.json({ ready: Boolean(process.env.CLAUDE_API_KEY), passcode: Boolean(process.env.SCAN_PASSCODE) });
}

export async function POST(request: Request) {
  const key = process.env.CLAUDE_API_KEY;
  const passcode = process.env.SCAN_PASSCODE;
  if (!key) return fail(503, "Not set up");

  const now = Date.now();
  wrong = wrong.filter((time) => time > now - 60_000);
  if (wrong.length >= MAX_WRONG_PER_MINUTE) return fail(429, "Too many wrong passcodes");

  const form = await request.formData().catch(() => null);
  if (!form) return fail(400, "Invalid form");
  const given = form.get("passcode");
  if (passcode && (typeof given !== "string" || !timingSafeEqual(hash(given), hash(passcode)))) {
    wrong.push(now);
    return fail(401, "Wrong passcode");
  }

  const text = form.get("context");
  let json: unknown = null;
  try {
    json = JSON.parse(typeof text === "string" ? text : "");
  } catch {
    // Handled by the check below.
  }
  const context = contextSchema.safeParse(json);
  const files = form.getAll("image");
  if (!context.success || !files.length || files.length > MAX_IMAGES) return fail(400, "Invalid data");

  const images = [];
  for (const file of files) {
    if (!(file instanceof Blob) || file.size > MAX_IMAGE_BYTES) return fail(400, "Invalid image");
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return fail(400, "Invalid image");
    images.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: bytes.toString("base64") } });
  }

  if (!(await allowed())) return fail(429, "Too many scans");

  const { data } = context;
  const prompt = data.mode === "invoice" ? invoiceRequest(data.suppliers, data.products) : goodsRequest(data.lines, images.length);
  const schema = data.mode === "invoice" ? invoiceSchema : goodsSchema;

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 16000,
      messages: [{ role: "user", content: [...images, { type: "text", text: prompt }] }],
      output_config: { format: { type: "json_schema", schema } },
    }),
    signal: AbortSignal.timeout(55_000),
  }).catch(() => null);
  if (!response) return fail(504, "No answer");

  const answer = await response.json().catch(() => null);
  if (!response.ok) {
    // Visible in the Vercel logs. The message never contains the key.
    console.error("Scan failed", response.status, answer?.error?.type, answer?.error?.message);
    return fail(response.status === 429 ? 429 : 502, "The model did not answer");
  }
  if (answer?.stop_reason !== "end_turn") return fail(422, "Not readable");
  try {
    const parts: { type: string; text?: string }[] = answer.content;
    return Response.json(JSON.parse(parts.filter((part) => part.type === "text").at(-1)?.text ?? ""));
  } catch {
    return fail(422, "Not readable");
  }
}
