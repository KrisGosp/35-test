// Language helpers that work on both the server and the client.
import type { Text } from "@/widgets/types";

export type Lang = keyof Text;

export const LANG_COOKIE = "lang";

export function parseLang(value: string | undefined): Lang {
  return value === "en" ? "en" : "bg";
}
