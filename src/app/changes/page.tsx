import { BackLink } from "@/components/back-link";
import { ChangesBoard } from "@/components/changes-board";
import { getText } from "@/lib/server-lang";

export default async function ChangesPage() {
  const { t } = await getText();

  return (
    <>
      <BackLink href="/" label={t({ bg: "Начало", en: "Home" })} />
      <h1 className="mt-2 text-2xl font-bold">{t({ bg: "Какво ново", en: "What's new" })}</h1>
      <p className="mt-1 mb-6 text-muted">
        {t({ bg: "Най-важните промени в приложението", en: "The most important changes in the app" })}
      </p>
      <ChangesBoard />
    </>
  );
}
