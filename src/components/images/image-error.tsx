"use client";

import { useText } from "@/lib/i18n";
import type { ImageError } from "@/lib/use-images";
import type { Text } from "@/widgets/types";

const messages: Record<ImageError, Text> = {
  load: { bg: "Снимките не се заредиха. Презареди страницата.", en: "The images did not load. Reload the page." },
  unreadable: {
    bg: "Този файл не може да се отвори като снимка. Опитай с JPEG или PNG.",
    en: "This file could not be opened as an image. Try a JPEG or PNG.",
  },
  full: {
    bg: "Няма място за още снимки. Изтрий някоя и опитай пак.",
    en: "There is no room for more images. Delete one and try again.",
  },
  busy: { bg: "Твърде много снимки наведнъж. Изчакай минута.", en: "Too many images at once. Wait a minute." },
  upload: { bg: "Снимката не се качи. Опитай пак.", en: "The image was not uploaded. Try again." },
  delete: { bg: "Снимката не се изтри. Опитай пак.", en: "The image was not deleted. Try again." },
};

export function ImageErrorMessage({ error }: { error: ImageError | null }) {
  const { t } = useText();
  return (
    error && (
      <p role="alert" className="mt-3 text-danger">
        {t(messages[error])}
      </p>
    )
  );
}
