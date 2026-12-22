"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type Message = { id: number; author: string; body: string; createdAt: string };

const POLL_MS = 4_000;
const IDLE_MS = 10 * 60_000;

function merge(current: Message[], incoming: Message[]) {
  const known = new Set(current.map((message) => message.id));
  const added = incoming.filter((message) => !known.has(message.id));
  if (added.length === 0) return current;
  return [...current, ...added].sort((a, b) => a.id - b.id);
}

// Loads messages and polls for new ones while `visible` is true.
// Polling stops when the tab is hidden or after 10 quiet minutes, so the
// database can go to sleep. Focus, a tap or a key press starts it again.
export function useMessages(visible: boolean) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  // Newest id seen by polling. Sent messages do not move it, so a message
  // that someone else saved just before mine is never skipped.
  const lastId = useRef<number | null>(null);

  useEffect(() => {
    if (!visible) return;

    let stopped = false;
    let running = false; // a fetch is in progress or the next one is scheduled
    let fetching = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastActivity = Date.now();

    async function poll() {
      clearTimeout(timer);
      if (fetching) return;
      if (stopped || document.hidden || Date.now() - lastActivity > IDLE_MS) {
        running = false;
        return;
      }

      running = true;
      fetching = true;
      try {
        const query = lastId.current === null ? "" : `?after=${lastId.current}`;
        const response = await fetch(`/api/messages${query}`, { cache: "no-store" });
        if (!response.ok) throw new Error(`Status ${response.status}`);
        const incoming: Message[] = await response.json();
        if (incoming.length > 0) {
          lastId.current = incoming[incoming.length - 1].id;
          lastActivity = Date.now();
          setMessages((current) => merge(current, incoming));
        }
        setStatus("ready");
      } catch {
        setStatus("error");
      }
      fetching = false;
      if (stopped) return;
      timer = setTimeout(poll, POLL_MS);
    }

    function onActivity() {
      lastActivity = Date.now();
      if (!running) poll();
    }

    function onFocus() {
      lastActivity = Date.now();
      poll();
    }

    function onVisibilityChange() {
      if (!document.hidden) return onFocus();
      clearTimeout(timer);
      running = false;
    }

    poll();
    window.addEventListener("focus", onFocus);
    window.addEventListener("pointerdown", onActivity);
    window.addEventListener("keydown", onActivity);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [visible]);

  const send = useCallback(async (author: string, body: string) => {
    const response = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ author, body }),
    });
    if (!response.ok) throw new Error(`Status ${response.status}`);
    const saved: Message = await response.json();
    setMessages((current) => merge(current, [saved]));
  }, []);

  return { messages, status, send };
}
