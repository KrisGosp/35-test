"use client";

import { useRef, type ChangeEvent } from "react";
import { useText } from "@/lib/i18n";

// "Take a photo" opens the camera on a phone. On a computer it opens the file window.
export function AddImageButtons({
  onFiles,
  uploading,
  multiple = false,
}: {
  onFiles: (files: File[]) => void;
  uploading: boolean;
  multiple?: boolean;
}) {
  const { t } = useText();
  const camera = useRef<HTMLInputElement>(null);
  const device = useRef<HTMLInputElement>(null);

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ""; // allows the same file to be chosen again
    if (files.length > 0) onFiles(files);
  }

  return (
    <div>
      <input ref={camera} type="file" accept="image/*" capture="environment" onChange={onChange} className="hidden" />
      <input ref={device} type="file" accept="image/*" multiple={multiple} onChange={onChange} className="hidden" />
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={uploading}
          onClick={() => camera.current?.click()}
          className="min-h-12 rounded-lg bg-accent px-4 font-semibold text-on-accent disabled:opacity-50"
        >
          {t({ bg: "Снимай", en: "Take a photo" })}
        </button>
        <button
          type="button"
          disabled={uploading}
          onClick={() => device.current?.click()}
          className="min-h-12 rounded-lg border border-line bg-surface px-4 font-semibold hover:border-accent disabled:opacity-50"
        >
          {t({ bg: "Избери от устройството", en: "Choose from device" })}
        </button>
      </div>
      <p role="status" className={uploading ? "mt-3 text-muted" : "sr-only"}>
        {uploading && t({ bg: "Качване…", en: "Uploading…" })}
      </p>
    </div>
  );
}
