import { count, desc, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { images } from "@/lib/db/schema";

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
const MAX_THUMB_BYTES = 100 * 1024;
const MAX_PER_MINUTE = 30;
const MAX_TOTAL = 200; // about 100 MB of the free database

const nameSchema = z.string().trim().min(1).max(100);

const publicFields = { id: images.id, name: images.name, createdAt: images.createdAt };

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

// Returns the file as base64, or undefined when it is not a JPEG of an allowed size.
async function readJpeg(value: FormDataEntryValue | null, maxBytes: number) {
  if (!(value instanceof Blob) || value.size > maxBytes) return undefined;
  const bytes = Buffer.from(await value.arrayBuffer());
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return isJpeg ? bytes.toString("base64") : undefined;
}

export async function GET() {
  const all = await getDb().select(publicFields).from(images).orderBy(desc(images.createdAt));
  return Response.json(all);
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!form) return fail(400, "Invalid form");

  const name = nameSchema.safeParse(form.get("name"));
  const data = await readJpeg(form.get("image"), MAX_IMAGE_BYTES);
  const thumb = await readJpeg(form.get("thumb"), MAX_THUMB_BYTES);
  if (!name.success || !data || !thumb) return fail(400, "Invalid image");

  const db = getDb();
  const [[recent], [all]] = await Promise.all([
    db
      .select({ total: count() })
      .from(images)
      .where(gt(images.createdAt, sql`now() - interval '1 minute'`)),
    db.select({ total: count() }).from(images),
  ]);
  if (recent.total >= MAX_PER_MINUTE) return fail(429, "Too many images");
  if (all.total >= MAX_TOTAL) return fail(409, "The library is full");

  const [saved] = await db
    .insert(images)
    .values({
      name: name.data,
      data: sql`decode(${data}, 'base64')`,
      thumb: sql`decode(${thumb}, 'base64')`,
    })
    .returning(publicFields);
  return Response.json(saved, { status: 201 });
}
