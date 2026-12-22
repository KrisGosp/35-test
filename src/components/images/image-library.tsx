"use client";

import { useText } from "@/lib/i18n";
import { imageUrl, useImages } from "@/lib/use-images";
import { AddImageButtons } from "./add-image-buttons";
import { ImageErrorMessage } from "./image-error";
import { Thumb } from "./thumb";

export function ImageLibrary() {
  const { t } = useText();
  const { images, loading, uploading, error, upload, remove } = useImages();

  return (
    <div>
      <AddImageButtons onFiles={upload} uploading={uploading} multiple />
      <ImageErrorMessage error={error} />

      {loading ? (
        <p className="mt-6 text-muted">{t({ bg: "Зареждане…", en: "Loading…" })}</p>
      ) : images.length === 0 ? (
        !error && (
          <p className="mt-6 rounded-xl border border-dashed border-line p-6 text-muted">
            {t({ bg: "Няма снимки. Добави първата.", en: "No images. Add the first one." })}
          </p>
        )
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((image) => (
            <li key={image.id} className="overflow-hidden rounded-xl border border-line bg-surface">
              <a href={imageUrl(image.id)} target="_blank" rel="noreferrer" className="block">
                <Thumb image={image} />
              </a>
              <div className="flex items-center">
                <span className="min-w-0 flex-1 truncate pl-3 text-sm text-muted">{image.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    const question = t({
                      bg: "Да изтрия ли снимката? Уиджетите, които я ползват, ще я загубят.",
                      en: "Delete this image? Widgets that use it will lose it.",
                    });
                    if (window.confirm(question)) remove(image.id);
                  }}
                  aria-label={`${t({ bg: "Изтрий", en: "Delete" })}: ${image.name}`}
                  className="size-11 shrink-0 rounded-lg text-2xl leading-none text-muted hover:text-danger"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
