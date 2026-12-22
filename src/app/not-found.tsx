import { BackLink } from "@/components/back-link";
import { getText } from "@/lib/server-lang";

export default async function NotFound() {
  const { t } = await getText();

  return (
    <>
      <h1 className="text-2xl font-bold">
        {t({ bg: "Няма такава страница", en: "Page not found" })}
      </h1>
      <p className="mt-2 mb-4 text-muted">
        {t({ bg: "Провери адреса или се върни в началото.", en: "Check the address or go back home." })}
      </p>
      <BackLink href="/" label={t({ bg: "Начало", en: "Home" })} />
    </>
  );
}
