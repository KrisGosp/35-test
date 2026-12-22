"use client";

import { useRouter } from "next/navigation";
import { useText } from "@/lib/i18n";
import { LANG_COOKIE, type Lang } from "@/lib/lang";

const options: { lang: Lang; label: string; name: string }[] = [
  { lang: "bg", label: "BG", name: "Български" },
  { lang: "en", label: "EN", name: "English" },
];

function saveLang(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
}

export function LanguageSwitch() {
  const router = useRouter();
  const { lang: current, t } = useText();

  return (
    <div role="group" aria-label={t({ bg: "Език", en: "Language" })} className="flex">
      {options.map(({ lang, label, name }) => (
        <button
          key={lang}
          type="button"
          lang={lang}
          aria-label={name}
          aria-pressed={lang === current}
          onClick={() => {
            saveLang(lang);
            router.refresh();
          }}
          className={`h-11 min-w-11 rounded-lg px-3 text-sm font-semibold ${
            lang === current ? "bg-accent-soft text-accent" : "text-muted hover:text-foreground"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
