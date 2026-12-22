import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { getText } from "@/lib/server-lang";
import { getOwner } from "@/widgets/registry";

export default async function OwnerPage({ params }: PageProps<"/[owner]">) {
  const { owner } = await params;
  const found = getOwner(owner);
  if (!found) notFound();

  const { t } = await getText();

  return (
    <>
      <BackLink href="/" label={t({ bg: "Начало", en: "Home" })} />
      <h1 className="mt-2 text-2xl font-bold">{found.name}</h1>
      {found.widgets.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-line p-6 text-muted">
          {t({ bg: "Тук още няма уиджети.", en: "There are no widgets here yet." })}
        </p>
      ) : (
        <ul className="mt-6 grid gap-3">
          {found.widgets.map((widget) => (
            <li key={widget.slug}>
              <Link
                href={`/${owner}/${widget.slug}`}
                className="block rounded-xl border border-line bg-surface p-5 hover:border-accent"
              >
                <span className="block text-lg font-semibold">{t(widget.name)}</span>
                <span className="mt-1 block text-muted">{t(widget.description)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
