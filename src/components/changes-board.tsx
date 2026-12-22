"use client";

import { useState, type FormEvent } from "react";
import { useText } from "@/lib/i18n";
import { useWidgetItems } from "@/lib/use-widget-items";
import { useChatName } from "./chat/use-chat-name";

export function ChangesBoard() {
  const { lang, t } = useText();
  // The author is the chat name, or empty when no name is saved yet.
  const { items, add, remove, loading, error } = useWidgetItems<{ text: string; author: string }>(
    "shared/changes",
  );
  const author = useChatName() ?? "";
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const change = text.trim();
    if (!change || adding) return;
    setAdding(true);
    if (await add({ text: change, author })) setText("");
    setAdding(false);
  }

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString(lang === "bg" ? "bg-BG" : "en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  return (
    <div>
      <form onSubmit={submit}>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          readOnly={adding}
          rows={2}
          maxLength={500}
          aria-label={t({ bg: "Нова промяна", en: "New change" })}
          placeholder={t({ bg: "Например: добавени са снимки", en: "For example: added images" })}
          className="block w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-base"
        />
        <button
          type="submit"
          disabled={!text.trim() || adding}
          className="mt-2 h-12 w-full rounded-lg bg-accent px-5 font-semibold text-on-accent disabled:opacity-50 sm:w-auto"
        >
          {t({ bg: "Добави", en: "Add" })}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-3 text-danger">
          {error === "save"
            ? t({ bg: "Промяната не се запази. Опитай пак.", en: "The change was not saved. Try again." })
            : t({ bg: "Таблото не се зареди. Презареди страницата.", en: "The board did not load. Reload the page." })}
        </p>
      )}

      {loading ? (
        <p className="mt-6 text-muted">{t({ bg: "Зареждане…", en: "Loading…" })}</p>
      ) : items.length === 0 ? (
        !error && (
          <p className="mt-6 rounded-xl border border-dashed border-line p-6 text-muted">
            {t({ bg: "Още няма промени. Добави първата.", en: "No changes yet. Add the first one." })}
          </p>
        )
      ) : (
        <ul className="mt-6 grid gap-3">
          {[...items].reverse().map(({ id, data, createdAt }) => (
            <li key={id} className="flex items-start rounded-xl border border-line bg-surface">
              <div className="min-w-0 flex-1 py-4 pl-4">
                <p className="font-semibold break-words whitespace-pre-wrap">{data.text}</p>
                <p className="mt-1 text-sm break-words text-muted">
                  <time dateTime={createdAt}>{formatDate(createdAt)}</time>
                  {data.author && ` · ${data.author}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(t({ bg: "Да изтрия ли тази промяна?", en: "Delete this change?" }))) remove(id);
                }}
                aria-label={`${t({ bg: "Изтрий", en: "Delete" })}: ${data.text}`}
                className="m-1 size-11 shrink-0 rounded-lg text-2xl leading-none text-muted hover:text-danger"
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
