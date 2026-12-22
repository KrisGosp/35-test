"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type WidgetItem<T> = { id: string; data: T; createdAt: string };

async function request(url: string, method = "GET", data?: unknown) {
  const response = await fetch(url, {
    method,
    cache: "no-store",
    ...(data === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) }),
  });
  if (!response.ok) throw new Error(`Status ${response.status}`);
  return response.json();
}

// Storage for a widget. `widget` is "owner/slug", for example "gesh/prep-list".
// Loads on mount and on window focus. add, update and remove return true when saved.
export function useWidgetItems<T extends object>(widget: string) {
  const url = `/api/items/${widget.replace("/", "--")}`;
  const [items, setItems] = useState<WidgetItem<T>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<"load" | "save" | null>(null);
  const saving = useRef(0); // saves in progress
  const saves = useRef(0); // saves started so far
  const reloadAfterSave = useRef(false);

  const load = useCallback(async () => {
    try {
      let loaded: WidgetItem<T>[];
      let before: number;
      do {
        // Load again if something was saved meanwhile: the result may be old.
        before = saves.current;
        loaded = await request(url);
      } while (saving.current === 0 && before !== saves.current);
      if (saving.current > 0) reloadAfterSave.current = true;
      else setItems(loaded);
      setError((current) => (current === "load" ? null : current));
    } catch {
      setError("load");
    }
    setLoading(false);
  }, [url]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  async function save(action: () => Promise<void>) {
    saves.current++;
    saving.current++;
    setError(null);
    let saved = true;
    try {
      await action();
    } catch {
      saved = false;
      reloadAfterSave.current = true;
    }
    saving.current--;
    if (saving.current === 0 && reloadAfterSave.current) {
      reloadAfterSave.current = false;
      await load();
    }
    if (!saved) setError("save");
    return saved;
  }

  function add(data: T) {
    return save(async () => {
      const saved: WidgetItem<T> = await request(url, "POST", data);
      setItems((current) => [...current, saved]);
    });
  }

  // update and remove show the change at once; a failed save reloads the real items.
  function update(id: string, data: Partial<T>) {
    return save(async () => {
      setItems((current) =>
        current.map((item) => (item.id === id ? { ...item, data: { ...item.data, ...data } } : item)),
      );
      await request(`${url}/${id}`, "PATCH", data);
    });
  }

  function remove(id: string) {
    return save(async () => {
      setItems((current) => current.filter((item) => item.id !== id));
      await request(`${url}/${id}`, "DELETE");
    });
  }

  return { items, add, update, remove, loading, error };
}
