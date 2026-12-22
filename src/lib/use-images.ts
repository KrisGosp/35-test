"use client";

import { useCallback, useEffect, useState } from "react";
import { shrinkImage } from "./shrink-image";

export type SharedImage = { id: string; name: string; createdAt: string };

export type ImageError = "load" | "unreadable" | "full" | "busy" | "upload" | "delete";

export function imageUrl(id: string, size?: "thumb") {
  return `/api/images/${id}${size ? `?size=${size}` : ""}`;
}

async function uploadOne(file: File): Promise<SharedImage | ImageError> {
  let shrunk;
  try {
    shrunk = await shrinkImage(file);
  } catch {
    return "unreadable";
  }

  const form = new FormData();
  form.set("name", file.name.trim().slice(0, 100) || "photo.jpg");
  form.set("image", shrunk.full, "image.jpg");
  form.set("thumb", shrunk.thumb, "thumb.jpg");
  try {
    const response = await fetch("/api/images", { method: "POST", body: form });
    if (response.status === 409) return "full";
    if (response.status === 429) return "busy";
    return response.ok ? await response.json() : "upload";
  } catch {
    return "upload";
  }
}

// The images shared by all widgets. Loads on mount and on window focus.
export function useImages() {
  const [images, setImages] = useState<SharedImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<ImageError | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/images", { cache: "no-store" });
      if (!response.ok) throw new Error(`Status ${response.status}`);
      setImages(await response.json());
      setError((current) => (current === "load" ? null : current));
    } catch {
      setError("load");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  // Uploads one by one, because phones run out of memory with many large photos.
  // Returns the images that were saved.
  async function upload(files: File[]) {
    setUploading(true);
    setError(null);
    const saved: SharedImage[] = [];
    for (const file of files) {
      const result = await uploadOne(file);
      if (typeof result === "string") {
        setError(result);
        if (result === "full" || result === "busy") break;
      } else {
        saved.push(result);
      }
    }
    // Load the list again, so a reload that started before the upload cannot hide it.
    if (saved.length > 0) await load();
    setUploading(false);
    return saved;
  }

  async function remove(id: string) {
    setError(null);
    try {
      const response = await fetch(`/api/images/${id}`, { method: "DELETE" });
      // 404 means that someone else has already deleted it.
      if (!response.ok && response.status !== 404) throw new Error(`Status ${response.status}`);
      setImages((current) => current.filter((image) => image.id !== id));
    } catch {
      setError("delete");
    }
  }

  return { images, loading, uploading, error, upload, remove };
}
