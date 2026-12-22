"use client";

import { useSyncExternalStore } from "react";

const KEY = "chat.name";
const CHANGED = "chat-name-changed";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

export function saveChatName(name: string) {
  localStorage.setItem(KEY, name.trim());
  window.dispatchEvent(new Event(CHANGED));
}

// undefined while the page is still loading, "" when no name is saved yet.
export function useChatName(): string | undefined {
  return useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) ?? "",
    () => undefined,
  );
}

export function sameName(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}
