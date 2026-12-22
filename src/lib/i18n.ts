"use client";

import { createContext, createElement, useContext, type ReactNode } from "react";
import type { Text } from "@/widgets/types";
import type { Lang } from "./lang";

const LangContext = createContext<Lang>("bg");

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return createElement(LangContext.Provider, { value: lang }, children);
}

// Usage: const { t } = useText();  t({ bg: "Добави", en: "Add" })
export function useText() {
  const lang = useContext(LangContext);
  return { lang, t: (text: Text) => text[lang] };
}
