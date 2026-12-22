"use client";

// Products by category, the same way on every screen.
import { useText } from "@/lib/i18n";
import { groupRank, GroupTile } from "./icons";
import type { CatalogProduct } from "./types";
import type { Kitchen } from "./use-kitchen";

// One product with its copies at every supplier, first choice first.
export type Family = CatalogProduct[];
export type Group = { title: string; families: Family[] };

// All products, or only those of one supplier. Without a supplier each product is there once.
export function groupProducts(kitchen: Kitchen, supplier: string, matches: (product: CatalogProduct) => boolean): Group[] {
  const families = supplier
    ? kitchen.productsOf(supplier).map((product) => [product])
    : [...kitchen.families.values()].sort((a, b) => a[0].name.localeCompare(b[0].name, "bg"));
  const groups = new Map<string, Family[]>();
  for (const family of families) {
    if (!matches(family[0])) continue;
    const group = groups.get(family[0].group);
    if (group) group.push(family);
    else groups.set(family[0].group, [family]);
  }
  return [...groups]
    .map(([title, list]) => ({ title, families: list }))
    .sort((a, b) => groupRank(a.title) - groupRank(b.title) || a.title.localeCompare(b.title, "bg"));
}

// Shows one category only. Pressing it again shows everything.
export function GroupFilter({ groups, chosen, onChange }: { groups: Group[]; chosen: string | null; onChange: (group: string | null) => void }) {
  const { t } = useText();
  if (groups.length < 2) return null;
  const look = (on: boolean) =>
    `min-h-11 shrink-0 rounded-full px-4 text-[15px] font-semibold ${on ? "bg-accent text-on-accent" : "bg-surface shadow-sm"}`;

  return (
    <div role="group" aria-label={t({ bg: "Категории", en: "Categories" })} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
      <button type="button" aria-pressed={chosen === null} onClick={() => onChange(null)} className={look(chosen === null)}>
        {t({ bg: "Всички категории", en: "All categories" })}
      </button>
      {groups.map(({ title }) => (
        <button key={title} type="button" aria-pressed={chosen === title} onClick={() => onChange(chosen === title ? null : title)} className={look(chosen === title)}>
          {title || t({ bg: "Други", en: "Other" })}
        </button>
      ))}
    </div>
  );
}

export function GroupHeading({ title, count }: { title: string; count: number }) {
  const { t } = useText();
  return (
    <h3 className="flex items-center gap-3 pb-2 text-lg font-bold">
      <GroupTile group={title} />
      <span className="min-w-0 flex-1 break-words">{title || t({ bg: "Други", en: "Other" })}</span>
      <span className="text-sm font-medium text-muted">{count}</span>
    </h3>
  );
}
