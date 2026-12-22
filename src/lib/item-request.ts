// Input checks shared by the item routes.
import { z } from "zod";
import { getWidget } from "@/widgets/registry";

const MAX_BYTES = 10 * 1024;

const bodySchema = z.object({ data: z.record(z.string(), z.unknown()) });

// "gesh--prep-list" in the address is "gesh/prep-list" in the database.
// Returns undefined when the widget is not in the registry.
export function parseWidget(param: string) {
  const [owner, ...rest] = param.split("--");
  const slug = rest.join("--");
  return getWidget(owner, slug) ? `${owner}/${slug}` : undefined;
}

export function isTooLarge(data: unknown) {
  return new TextEncoder().encode(JSON.stringify(data)).length > MAX_BYTES;
}

export async function parseData(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  return parsed.success && !isTooLarge(parsed.data.data) ? parsed.data.data : undefined;
}

export function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}
