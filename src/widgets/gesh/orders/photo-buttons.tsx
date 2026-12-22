"use client";

import { useState, type ChangeEvent } from "react";
import { useText } from "@/lib/i18n";
import { Icon } from "./icons";
import { MAX_PHOTOS, readPasscode, ScanError, useScanReady, type Photo } from "./scan";
import { field, Labelled, primary, soft } from "./ui";

// Photos for one scan. They stay in memory and are not saved anywhere.
export function usePhotos() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [passcode, setPasscode] = useState(readPasscode);
  const needed = useScanReady() === "passcode";
  const [rejected, setRejected] = useState(!passcode);
  return {
    photos,
    passcode,
    setPasscode,
    needed,
    askPasscode: needed && rejected,
    // Called after a failed scan, so a changed passcode can be typed again.
    failed: (error: unknown) => error instanceof ScanError && error.status === 401 && setRejected(true),
    add: (files: File[]) =>
      setPhotos((current) => [...current, ...files.map((file) => ({ file, url: URL.createObjectURL(file) }))].slice(0, MAX_PHOTOS)),
    remove: (photo: Photo) => {
      URL.revokeObjectURL(photo.url);
      setPhotos((current) => current.filter((item) => item !== photo));
    },
  };
}

export function PhotoButtons({
  source,
  label,
  action,
  busy,
  onScan,
}: {
  source: ReturnType<typeof usePhotos>;
  label: string;
  action: string;
  busy: boolean;
  onScan: () => void;
}) {
  const { t } = useText();
  const { photos, passcode, setPasscode, needed, askPasscode, add, remove } = source;

  function choose(event: ChangeEvent<HTMLInputElement>) {
    add([...(event.target.files ?? [])]);
    event.target.value = ""; // the same photo can be chosen again
  }
  const input = "absolute inset-0 h-full w-full cursor-pointer opacity-0";

  if (busy) {
    return (
      <div role="status" className="grid w-full gap-3 rounded-2xl bg-accent-soft p-4 font-semibold text-accent">
        {t({ bg: "Гледам снимките… Обикновено отнема под минута.", en: "Looking at the photos… It usually takes under a minute." })}
        <span className="h-2 animate-pulse rounded-full bg-accent" />
      </div>
    );
  }
  return (
    <div className="grid w-full gap-3">
      <div className="grid grid-cols-2 gap-2">
        <label className={`${primary} relative overflow-hidden`}>
          <Icon name="camera" />
          {label}
          <input type="file" accept="image/*" capture="environment" onChange={choose} className={input} />
        </label>
        <label className={`${soft} relative overflow-hidden`}>
          {t({ bg: "Галерия", en: "Gallery" })}
          <input type="file" accept="image/*" multiple onChange={choose} className={input} />
        </label>
      </div>
      {photos.length > 0 && (
        <>
          <div className="flex flex-wrap gap-2">
            {photos.map((photo, index) => (
              <div key={photo.url} className="relative h-28 w-22 overflow-hidden rounded-2xl bg-background">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, nothing to optimize */}
                <img src={photo.url} alt={`${t({ bg: "Снимка", en: "Photo" })} ${index + 1}`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => remove(photo)}
                  aria-label={`${t({ bg: "Махни снимка", en: "Remove photo" })} ${index + 1}`}
                  className="absolute top-1 right-1 grid size-9 place-items-center rounded-full bg-black/70 text-white"
                >
                  <Icon name="x" className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
          {askPasscode && (
            <Labelled label={t({ bg: "Парола за снимките", en: "Passcode for photos" })}>
              <input type="password" autoComplete="off" value={passcode} onChange={(event) => setPasscode(event.target.value)} maxLength={100} className={field} />
            </Labelled>
          )}
          <button type="button" className={primary} disabled={needed && !passcode} onClick={onScan}>
            {action}
          </button>
        </>
      )}
    </div>
  );
}
