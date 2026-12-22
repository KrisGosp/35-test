import { BackLink } from "@/components/back-link";
import { ImageLibrary } from "@/components/images/image-library";
import { getText } from "@/lib/server-lang";

export default async function ImagesPage() {
  const { t } = await getText();

  return (
    <>
      <BackLink href="/" label={t({ bg: "Начало", en: "Home" })} />
      <h1 className="mt-2 text-2xl font-bold">{t({ bg: "Общи снимки", en: "Shared images" })}</h1>
      <p className="mt-1 mb-6 text-muted">
        {t({
          bg: "Всеки с адреса на сайта вижда тези снимки. Не качвай лични данни или цени.",
          en: "Anyone with the site address can see these images. Do not upload personal data or prices.",
        })}
      </p>
      <ImageLibrary />
    </>
  );
}
