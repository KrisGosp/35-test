import Link from "next/link";
import { getText } from "@/lib/server-lang";
import { owners } from "@/widgets/registry";

export default async function HomePage() {
  const { t } = await getText();

  return (
    <>
      <h1 className="text-2xl font-bold">
        {t({ bg: "Чии уиджети да отворя?", en: "Whose widgets do you need?" })}
      </h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {Object.entries(owners).map(([owner, { name }]) => (
          <Link
            key={owner}
            href={`/${owner}`}
            className="flex min-h-36 items-center justify-center rounded-2xl bg-accent p-6 text-3xl font-bold text-on-accent hover:opacity-90"
          >
            {name}
          </Link>
        ))}
      </div>
      <Link
        href="/images"
        className="mt-4 block rounded-2xl border border-line bg-surface p-5 hover:border-accent"
      >
        <span className="block text-lg font-semibold">{t({ bg: "Общи снимки", en: "Shared images" })}</span>
        <span className="mt-1 block text-muted">
          {t({ bg: "Снимки, които всички уиджети могат да ползват", en: "Images that every widget can use" })}
        </span>
      </Link>
    </>
  );
}
