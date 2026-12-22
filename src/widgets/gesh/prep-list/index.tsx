"use client";

import { useState, type FormEvent } from "react";
import { useText } from "@/lib/i18n";
import { useWidgetItems } from "@/lib/use-widget-items";

export function PrepList() {
  const { t } = useText();
  const { items, add, update, remove, loading, error } = useWidgetItems<{
    text: string;
    done: boolean;
  }>("gesh/prep-list");
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);

  const completed = items.filter((item) => item.data.done);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const task = text.trim();
    if (!task || adding) return;
    setAdding(true);
    if (await add({ text: task, done: false })) setText("");
    setAdding(false);
  }

  return (
    <div>
      <form onSubmit={submit} className="flex gap-2">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          readOnly={adding}
          maxLength={200}
          aria-label={t({ bg: "Нова задача", en: "New task" })}
          placeholder={t({ bg: "Например: нарежи лук", en: "For example: chop onions" })}
          className="h-12 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-base"
        />
        <button
          type="submit"
          disabled={!text.trim() || adding}
          className="h-12 rounded-lg bg-accent px-5 font-semibold text-on-accent disabled:opacity-50"
        >
          {t({ bg: "Добави", en: "Add" })}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-3 text-danger">
          {error === "save"
            ? t({ bg: "Промяната не се запази. Опитай пак.", en: "The change was not saved. Try again." })
            : t({ bg: "Списъкът не се зареди. Презареди страницата.", en: "The list did not load. Reload the page." })}
        </p>
      )}

      {loading ? (
        <p className="mt-6 text-muted">{t({ bg: "Зареждане…", en: "Loading…" })}</p>
      ) : items.length === 0 ? (
        !error && (
          <p className="mt-6 rounded-xl border border-dashed border-line p-6 text-muted">
            {t({ bg: "Няма задачи. Добави първата.", en: "No tasks. Add the first one." })}
          </p>
        )
      ) : (
        <>
          <ul className="mt-6 divide-y divide-line rounded-xl border border-line bg-surface">
            {items.map(({ id, data }) => (
              <li key={id} className="flex items-center">
                <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-4">
                  <input
                    type="checkbox"
                    checked={data.done}
                    onChange={(event) => update(id, { done: event.target.checked })}
                    className="size-6 shrink-0 accent-accent"
                  />
                  <span className={`min-w-0 break-words ${data.done ? "text-muted line-through" : ""}`}>
                    {data.text}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => remove(id)}
                  aria-label={`${t({ bg: "Изтрий", en: "Delete" })}: ${data.text}`}
                  className="mx-1 size-11 shrink-0 rounded-lg text-2xl leading-none text-muted hover:text-danger"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex min-h-11 items-center justify-between gap-3">
            <p className="text-muted">
              {t({ bg: "Остават", en: "Left to do" })}: {items.length - completed.length}
            </p>
            {completed.length > 0 && (
              <button
                type="button"
                onClick={() => Promise.all(completed.map((item) => remove(item.id)))}
                className="h-11 rounded-lg px-3 font-semibold text-accent hover:underline"
              >
                {t({ bg: "Изчисти готовите", en: "Clear completed" })}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
