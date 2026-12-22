import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { images } from "@/lib/db/schema";

type Context = RouteContext<"/api/images/[id]">;

function notFound() {
  return Response.json({ error: "Image not found" }, { status: 404 });
}

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return notFound();

  const small = new URL(request.url).searchParams.get("size") === "thumb";
  const [found] = await getDb()
    .select({ base64: sql<string>`encode(${small ? images.thumb : images.data}, 'base64')` })
    .from(images)
    .where(eq(images.id, id));
  if (!found) return notFound();

  return new Response(Buffer.from(found.base64, "base64"), {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      // An image never changes, so each device downloads it once.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return notFound();

  const [deleted] = await getDb().delete(images).where(eq(images.id, id)).returning({ id: images.id });
  return deleted ? Response.json(deleted) : notFound();
}
