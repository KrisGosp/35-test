"use client";

import { useState } from "react";
import { useText } from "@/lib/i18n";
import { saveChatName } from "./use-chat-name";

export function NameForm({ current, onDone }: { current: string; onDone: () => void }) {
  const { t } = useText();
  const [name, setName] = useState(current);

  return (
    <form
      className="border-t border-line p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return;
        saveChatName(name);
        onDone();
      }}
    >
      <label htmlFor="chat-name" className="mb-2 block text-sm font-semibold">
        {t({ bg: "Как се казваш?", en: "What is your name?" })}
      </label>
      <div className="flex gap-2">
        <input
          id="chat-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={30}
          autoComplete="given-name"
          className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-background px-3 text-base"
        />
        <button
          type="submit"
          disabled={!name.trim()}
          className="h-11 rounded-lg bg-accent px-4 font-semibold text-on-accent disabled:opacity-50"
        >
          {t({ bg: "Запази", en: "Save" })}
        </button>
      </div>
      {current && (
        <button
          type="button"
          onClick={onDone}
          className="mt-1 h-11 rounded-lg px-2 text-sm font-medium text-muted hover:text-foreground"
        >
          {t({ bg: "Отказ", en: "Cancel" })}
        </button>
      )}
    </form>
  );
}
