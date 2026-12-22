"use client";

import { useEffect, useRef } from "react";
import { useText } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { sameName } from "./use-chat-name";
import type { Message } from "./use-messages";

const NEAR_BOTTOM_PX = 120;

function formatTime(iso: string, lang: Lang) {
  const date = new Date(iso);
  const today = date.toDateString() === new Date().toDateString();
  return date.toLocaleString(lang === "bg" ? "bg-BG" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    ...(today ? {} : { day: "numeric", month: "short" }),
  });
}

export function MessageList({
  messages,
  status,
  myName,
  visible,
}: {
  messages: Message[];
  status: "loading" | "ready" | "error";
  myName: string;
  visible: boolean;
}) {
  const { lang, t } = useText();
  const list = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);

  function scrollToNewest() {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
    nearBottom.current = true;
  }

  useEffect(() => {
    if (visible) scrollToNewest();
  }, [visible]);

  useEffect(() => {
    if (nearBottom.current) scrollToNewest();
  }, [messages]);

  return (
    <div
      ref={list}
      onScroll={(event) => {
        const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
        nearBottom.current = scrollHeight - scrollTop - clientHeight < NEAR_BOTTOM_PX;
      }}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3"
    >
      {messages.length === 0 && status !== "error" && (
        <p className="p-4 text-center text-muted">
          {status === "loading"
            ? t({ bg: "Зареждане…", en: "Loading…" })
            : t({ bg: "Още няма съобщения. Напиши първото.", en: "No messages yet. Write the first one." })}
        </p>
      )}
      <ol aria-live="polite" className="flex flex-col gap-3">
        {messages.map((message) => {
          const mine = sameName(message.author, myName);
          return (
            <li key={message.id} className={`max-w-[85%] ${mine ? "self-end" : "self-start"}`}>
              {!mine && (
                <p className="mb-1 px-1 text-sm font-semibold break-words text-muted">{message.author}</p>
              )}
              <div
                className={`rounded-2xl px-3 py-2 ${
                  mine ? "bg-accent text-on-accent" : "bg-background text-foreground"
                }`}
              >
                <p className="break-words whitespace-pre-wrap">{message.body}</p>
                <time dateTime={message.createdAt} className="mt-0.5 block text-right text-xs">
                  {formatTime(message.createdAt, lang)}
                </time>
              </div>
            </li>
          );
        })}
      </ol>
      {status === "error" && (
        <p role="status" className="p-4 text-center text-sm text-danger">
          {t({
            bg: "Чатът не се зарежда. Опитваме отново.",
            en: "The chat is not loading. Trying again.",
          })}
        </p>
      )}
    </div>
  );
}
