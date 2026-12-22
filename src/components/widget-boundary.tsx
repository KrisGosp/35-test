"use client";

import { catchError, type ErrorInfo } from "next/error";
import { useText } from "@/lib/i18n";

function WidgetError({ retry }: { retry: () => void }) {
  const { t } = useText();
  return (
    <div role="alert" className="rounded-xl border border-line bg-surface p-5">
      <p className="font-semibold">
        {t({ bg: "Този уиджет спря да работи.", en: "This widget stopped working." })}
      </p>
      <button
        type="button"
        onClick={retry}
        className="mt-4 h-11 rounded-lg bg-accent px-4 font-semibold text-on-accent"
      >
        {t({ bg: "Опитай пак", en: "Try again" })}
      </button>
    </div>
  );
}

function Fallback(_props: object, { retry }: ErrorInfo) {
  return <WidgetError retry={() => retry()} />;
}

// Keeps a broken widget from taking down the rest of the page.
export const WidgetBoundary = catchError(Fallback);
