"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useText } from "@/lib/i18n";
import { MessageList } from "./message-list";
import { NameForm } from "./name-form";
import { useChatName } from "./use-chat-name";
import { useMessages } from "./use-messages";

const DESKTOP = "(min-width: 1024px)"; // same as the "lg:" classes below

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useIsDesktop() {
  return useSyncExternalStore(
    subscribeToWidth,
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

export function Chat() {
  const { t } = useText();
  const [open, setOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);

  const name = useChatName();
  const visible = useIsDesktop() || open;
  const { messages, status, send } = useMessages(visible);

  useEffect(() => {
    if (open) closeButton.current?.focus();
  }, [open]);

  function close() {
    setOpen(false);
    requestAnimationFrame(() => openButton.current?.focus());
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const body = draft.trim();
    if (!body || !name || sending) return;
    setSending(true);
    setSendFailed(false);
    try {
      await send(name, body);
      setDraft("");
    } catch {
      setSendFailed(true); // the text stays in the box
    }
    setSending(false);
  }

  return (
    <>
      <button
        ref={openButton}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t({ bg: "Отвори чата", en: "Open chat" })}
        className={`fixed right-4 bottom-4 z-10 size-16 items-center justify-center rounded-full bg-accent text-on-accent shadow-lg lg:hidden ${
          open ? "hidden" : "flex"
        }`}
      >
        <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 5h16v11H10l-4 4v-4H4z" />
        </svg>
      </button>

      <aside
        aria-label={t({ bg: "Чат", en: "Chat" })}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) close();
        }}
        className={`fixed inset-0 z-20 h-dvh flex-col bg-surface lg:top-16 lg:left-auto lg:z-0 lg:flex lg:h-[calc(100dvh-4rem)] lg:w-[340px] lg:border-l lg:border-line ${
          open ? "flex" : "hidden"
        }`}
      >
        <div className="flex min-h-14 items-center gap-2 border-b border-line px-3">
          <h2 className="text-lg font-bold">{t({ bg: "Чат", en: "Chat" })}</h2>
          {name && (
            <div className="ml-auto flex min-w-0 items-center text-sm">
              <span className="truncate text-muted">{name}</span>
              <button
                type="button"
                onClick={() => setEditingName(true)}
                className="h-11 shrink-0 rounded-lg px-2 font-medium text-accent hover:underline"
              >
                {t({ bg: "промени", en: "change" })}
              </button>
            </div>
          )}
          <button
            ref={closeButton}
            type="button"
            onClick={close}
            aria-label={t({ bg: "Затвори чата", en: "Close chat" })}
            className={`size-11 shrink-0 rounded-lg text-2xl leading-none lg:hidden ${name ? "" : "ml-auto"}`}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <MessageList messages={messages} status={status} myName={name ?? ""} visible={visible} />

        {name === undefined ? null : !name || editingName ? (
          <NameForm current={name} onDone={() => setEditingName(false)} />
        ) : (
          <form onSubmit={submit} className="border-t border-line p-3">
            {sendFailed && (
              <p role="alert" className="mb-2 text-sm text-danger">
                {t({
                  bg: "Съобщението не се изпрати. Опитай пак.",
                  en: "The message was not sent. Try again.",
                })}
              </p>
            )}
            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    submit();
                  }
                }}
                rows={2}
                maxLength={1000}
                readOnly={sending}
                aria-label={t({ bg: "Съобщение", en: "Message" })}
                placeholder={t({ bg: "Напиши съобщение", en: "Write a message" })}
                className="min-w-0 flex-1 resize-none rounded-lg border border-line bg-background px-3 py-2 text-base"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                className="h-11 rounded-lg bg-accent px-4 font-semibold text-on-accent disabled:opacity-50"
              >
                {t({ bg: "Прати", en: "Send" })}
              </button>
            </div>
          </form>
        )}
      </aside>
    </>
  );
}
