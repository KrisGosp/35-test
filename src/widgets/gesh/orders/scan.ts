"use client";

// Sends photos to the scan route and turns the answers into invoice lines.
import { useEffect, useState } from "react";
import type { Text } from "@/widgets/types";
import { day, normalize, quantity, round, UNITS } from "./format";
import type { InvoiceLine } from "./types";
import type { InvoiceDraft } from "./use-draft";
import type { Kitchen } from "./use-kitchen";

const ROUTE = "/api/scan";
const PASSCODE = "gesh.scan"; // kept on this device
const MAX_SIDE = 1568;
const MAX_UPLOAD = 4 * 1024 * 1024; // the hosting takes 4.5 MB per request
export const MAX_PHOTOS = 6;

export type Photo = { file: File; url: string };

export function readPasscode() {
  try {
    return localStorage.getItem(PASSCODE) ?? "";
  } catch {
    return "";
  }
}

function savePasscode(passcode: string) {
  try {
    localStorage.setItem(PASSCODE, passcode);
  } catch {
    // Private mode: it is asked again next time.
  }
}

// undefined while checking. "off" when the key is not in Vercel yet.
export function useScanReady() {
  const [ready, setReady] = useState<"off" | "on" | "passcode">();
  useEffect(() => {
    let active = true;
    fetch(ROUTE)
      .then((response) => response.json())
      .then((answer) => active && setReady(!answer.ready ? "off" : answer.passcode ? "passcode" : "on"))
      .catch(() => active && setReady("off"));
    return () => {
      active = false;
    };
  }, []);
  return ready;
}

export class ScanError extends Error {
  constructor(readonly status: number) {
    super("Scan failed");
  }
}

export function scanProblem(error: unknown): Text {
  const status = error instanceof ScanError ? error.status : 0;
  if (status === 401) return { bg: "Паролата не е вярна.", en: "Wrong passcode." };
  if (status === 415) return { bg: "Снимката не се отваря. Снимай пак.", en: "The photo does not open. Take it again." };
  if (status === 422) return { bg: "Не успях да прочета снимката. Снимай по-отблизо.", en: "The photo was not readable. Get closer." };
  if (status === 429) return { bg: "Стигнат е лимитът за снимки. Изчакай минута. Ако не стане, опитай утре.", en: "The photo limit is reached. Wait a minute. If that does not help, try tomorrow." };
  if (status === 503) return { bg: "Снимките още не са включени.", en: "Photos are not set up yet." };
  return { bg: "Не се получи. Провери връзката и опитай пак.", en: "It did not work. Check the connection and try again." };
}

// Small print stays readable when a page is sent as overlapping strips.
async function cut(file: File, parts: number) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    const count = height > width * 1.15 ? parts : 1;
    const overlap = count > 1 ? 0.12 : 0;
    const strip = height / (count - (count - 1) * overlap);
    const scale = Math.min(1, MAX_SIDE / Math.max(width, strip));
    return Array.from({ length: count }, (_, index) => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(strip * scale));
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, index * strip * (1 - overlap), width, strip, 0, 0, canvas.width, canvas.height);
      return canvas;
    });
  } catch {
    throw new ScanError(415);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new ScanError(415))), "image/jpeg", quality),
  );

async function scan(photos: Photo[], parts: number, passcode: string, context: object) {
  const pieces = (await Promise.all(photos.map(({ file }) => cut(file, parts)))).flat();
  let images: Blob[] = [];
  for (const quality of [0.85, 0.7, 0.5, 0.3]) {
    images = await Promise.all(pieces.map((piece) => toJpeg(piece, quality)));
    if (images.reduce((sum, { size }) => sum + size, 0) <= MAX_UPLOAD) break;
  }
  const form = new FormData();
  form.set("passcode", passcode);
  form.set("context", JSON.stringify(context));
  for (const image of images) form.append("image", image, "photo.jpg");

  const response = await fetch(ROUTE, { method: "POST", body: form });
  if (!response.ok) throw new ScanError(response.status);
  if (passcode) savePasscode(passcode);
  return response.json();
}

type InvoiceAnswer = {
  supplier: string | null;
  supplier_key: string | null;
  number: string | null;
  date: string | null;
  prices_include_vat: boolean;
  has_prices: boolean;
  lines: {
    name: string;
    qty: number | null;
    unit: string;
    packs: number | null;
    price: number | null;
    kind: "goods" | "extra" | "service";
    product: string | null;
  }[];
};

const amount = (value: number | null) => (typeof value === "number" && value >= 0 ? round(value, 4) : null);

export async function scanInvoice(photos: Photo[], passcode: string, kitchen: Kitchen): Promise<InvoiceDraft> {
  const answer: InvoiceAnswer = await scan(photos, photos.length > 2 ? 1 : photos.length > 1 ? 2 : 3, passcode, {
    mode: "invoice",
    suppliers: kitchen.suppliers.map(({ key, name }) => ({ key, name })),
    products: [...kitchen.products.values()].slice(0, 1000).map(({ id, name, unit, supplier }) => ({ id, name, unit, supplier })),
  });
  if (!answer.lines.length) throw new ScanError(422);

  const name = (answer.supplier ?? "").trim().slice(0, 60);
  const supplier =
    kitchen.supplier(answer.supplier_key ?? "") ?? kitchen.suppliers.find((item) => normalize(item.name) === normalize(name));
  const own = supplier ? kitchen.productsOf(supplier.key) : [];

  return {
    supplier: supplier?.key ?? "",
    newSupplier: supplier ? undefined : name,
    number: (answer.number ?? "").slice(0, 40),
    date: /^\d{4}-\d\d-\d\d$/.test(answer.date ?? "") ? answer.date! : day(new Date()),
    order: kitchen.orders.find((order) => order.status === "sent" && order.supplier === supplier?.key)?.id ?? "",
    view: "goods",
    lines: answer.lines
      .filter((line) => line.name.trim())
      .slice(0, 200)
      .map((line) => {
        const product = own.find((item) => item.id === line.product) ?? own.find((item) => normalize(item.name) === normalize(line.name));
        const qty = amount(line.qty);
        const price = amount(line.price);
        return {
          product: product?.id ?? "",
          name: product?.name ?? line.name.trim().slice(0, 80),
          printed: line.name.trim().slice(0, 120),
          unit: UNITS.includes(line.unit) ? line.unit : "бр",
          qty,
          got: qty,
          price: price !== null && answer.prices_include_vat ? round(price / 1.2, 4) : price,
          packs: amount(line.packs),
          ...(line.kind === "service" ? { service: true } : {}),
          ...(price === null && (!answer.has_prices || line.kind === "extra") ? { noPrice: true } : {}),
        };
      }),
  };
}

type GoodsAnswer = { items: { line: number; found: boolean; seen: number | null; sure: boolean }[]; extra: string[] };

const COUNTED = ["бр", "оп", "каса", "стек", "връзка"];

// A tick only when everything is there. A photo does not show kilograms, so those have to be weighed.
export function judge(line: InvoiceLine, item?: GoodsAnswer["items"][number]): NonNullable<InvoiceLine["check"]> {
  const no = (bg: string, en: string) => ({ state: "no" as const, why: { bg, en } });
  if (!item?.found) return no("Не го виждам на снимките", "Not in the photos");
  if (!item.sure) return no("Прилича, но не съм сигурен. Провери го.", "Looks similar, but not sure. Check it.");

  const counted = COUNTED.includes(line.unit);
  const expected = counted ? line.qty : line.packs;
  if (counted && expected == null) return no("Количеството не се чете на фактурата", "The invoice quantity is not readable");
  if (expected != null) {
    if (item.seen == null) return no("Виждам го, но не мога да го преброя", "Seen, but it cannot be counted");
    if (Math.abs(item.seen - expected) > 1e-9) {
      return no(`Виждам ${quantity(item.seen)}, по фактура ${quantity(expected)}`, `Seen ${quantity(item.seen)}, invoiced ${quantity(expected)}`);
    }
    if (counted) return { state: "ok", why: { bg: `Виждам ${quantity(item.seen)}`, en: `Seen ${quantity(item.seen)}` } };
  }
  return { state: "weigh", why: { bg: "Виждам го. Провери теглото.", en: "Seen. Check the weight." } };
}

export async function scanGoods(photos: Photo[], passcode: string, draft: InvoiceDraft): Promise<Partial<InvoiceDraft>> {
  const answer: GoodsAnswer = await scan(photos, 1, passcode, {
    mode: "goods",
    lines: draft.lines.flatMap((line, index) =>
      line.service ? [] : [{ line: index, name: line.printed || line.name, known: line.name }],
    ),
  });
  return {
    lines: draft.lines.map((line, index) =>
      line.service || line.check?.byHand ? line : { ...line, check: judge(line, answer.items.find((item) => item.line === index)) },
    ),
    extra: answer.extra.map((name) => name.slice(0, 60)).slice(0, 12),
  };
}
