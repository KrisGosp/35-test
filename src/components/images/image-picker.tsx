"use client";

import { useEffect, useRef, useState } from "react";
import { useText } from "@/lib/i18n";
import { useImages, type SharedImage } from "@/lib/use-images";
import { AddImageButtons } from "./add-image-buttons";
import { ImageErrorMessage } from "./image-error";
import { Thumb } from "./thumb";

// A button for widgets that need an image: take a photo, choose a file, or pick
// a shared image. Save `image.id` in the widget and show it with imageUrl(id).
export function ImagePicker({
  onPick,
  label,
}: {
  onPick: (image: SharedImage) => void;
  label?: string;
}) {
  const { t } = useText();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-12 rounded-lg border border-line bg-surface px-4 font-semibold hover:border-accent"
      >
        {label ?? t({ bg: "Добави снимка", en: "Add an image" })}
      </button>
      {open && (
        <PickerDialog
          onClose={() => setOpen(false)}
          onPick={(image) => {
            setOpen(false);
            onPick(image);
          }}
        />
      )}
    </>
  );
}

function PickerDialog({
  onPick,
  onClose,
}: {
  onPick: (image: SharedImage) => void;
  onClose: () => void;
}) {
  const { t } = useText();
  const { images, loading, uploading, error, upload } = useImages();
  const dialog = useRef<HTMLDialogElement>(null);
  const closed = useRef(false);

  useEffect(() => {
    const element = dialog.current;
    closed.current = false;
    element?.showModal();
    return () => {
      closed.current = true;
      element?.close();
    };
  }, []);

  async function uploadAndPick(files: File[]) {
    const [saved] = await upload(files);
    // The upload may finish after the person has closed the window.
    if (saved && !closed.current) onPick(saved);
  }

  return (
    <dialog
      ref={dialog}
      aria-label={t({ bg: "Избор на снимка", en: "Choose an image" })}
      onCancel={(event) => {
        // The file window sends its own "cancel", which must not close this one.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-line bg-surface p-4 text-foreground backdrop:bg-black/50"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold">{t({ bg: "Избор на снимка", en: "Choose an image" })}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t({ bg: "Затвори", en: "Close" })}
          className="size-11 shrink-0 rounded-lg text-2xl leading-none"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>

      <AddImageButtons onFiles={uploadAndPick} uploading={uploading} />
      <ImageErrorMessage error={error} />

      <h3 className="mt-5 mb-2 font-semibold">{t({ bg: "Общи снимки", en: "Shared images" })}</h3>
      {loading ? (
        <p className="text-muted">{t({ bg: "Зареждане…", en: "Loading…" })}</p>
      ) : images.length === 0 ? (
        !error && <p className="text-muted">{t({ bg: "Още няма снимки.", en: "No images yet." })}</p>
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {images.map((image) => (
            <li key={image.id}>
              <button
                type="button"
                disabled={uploading}
                onClick={() => onPick(image)}
                className="block w-full overflow-hidden rounded-lg border border-line hover:border-accent disabled:opacity-50"
              >
                <Thumb image={image} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </dialog>
  );
}
