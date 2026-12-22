// Reads the chosen language in server components.
import { cookies } from "next/headers";
import type { Text } from "@/widgets/types";
import { LANG_COOKIE, parseLang } from "./lang";

export async function getText() {
  const lang = parseLang((await cookies()).get(LANG_COOKIE)?.value);
  return { lang, t: (text: Text) => text[lang] };
}
