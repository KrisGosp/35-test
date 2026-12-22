"use client";

// Which supplier to order from first, when more than one sells the same product.
import { useText } from "@/lib/i18n";
import type { Text } from "@/widgets/types";
import { useOrders } from "./context";
import { unitPrice } from "./format";
import { SupplierTile } from "./icons";
import type { CatalogProduct } from "./types";

export type Priorities = Record<string, number>; // by supplier

export const CHOICES: Text[] = [
  { bg: "Първи избор", en: "First choice" },
  { bg: "Втори избор", en: "Second choice" },
  { bg: "Трети избор", en: "Third choice" },
];

// Closes the gap after a supplier is removed: 2 and 3 become 1 and 2.
export function closeGaps(priorities: Priorities): Priorities {
  const ranked = Object.entries(priorities).sort((a, b) => a[1] - b[1]);
  return Object.fromEntries(ranked.map(([supplier], index) => [supplier, index + 1]));
}

// Two suppliers never share a number: they swap. Choosing the same number again clears it.
export function choosePriority(priorities: Priorities, suppliers: string[], supplier: string, choice: number): Priorities {
  const { [supplier]: before, ...rest } = priorities;
  if (before === choice) return rest;
  const other = Object.keys(rest).find((key) => rest[key] === choice);
  if (other) {
    if (before) rest[other] = before;
    else delete rest[other];
  }
  // With two suppliers, choosing one also decides the other.
  if (suppliers.length === 2) rest[suppliers.find((key) => key !== supplier)!] = 3 - choice;
  return { ...rest, [supplier]: choice };
}

export function PriorityPicker({
  suppliers,
  priorities,
  onChange,
}: {
  suppliers: { key: string; name: string }[];
  priorities: Priorities;
  onChange: (priorities: Priorities) => void;
}) {
  const { t } = useText();
  const keys = suppliers.map(({ key }) => key);

  return (
    <section>
      <h3 className="text-lg font-bold">{t({ bg: "От коя да поръчваш първо?", en: "Who to order from first?" })}</h3>
      <p className="mt-1 text-sm text-muted">
        {t({
          bg: "1 е първият избор. Натисни номера пак, за да го махнеш.",
          en: "1 is the first choice. Tap the number again to clear it.",
        })}
      </p>
      {[...suppliers]
        .sort((a, b) => (priorities[a.key] ?? 9) - (priorities[b.key] ?? 9))
        .map(({ key, name }) => (
          <div key={key} className="flex items-center gap-3 py-1.5">
            <SupplierTile name={name} small />
            <span className="min-w-0 flex-1 font-semibold break-words">{name}</span>
            {CHOICES.slice(0, suppliers.length).map((choice, index) => {
              const chosen = priorities[key] === index + 1;
              return (
                <button
                  key={choice.en}
                  type="button"
                  aria-pressed={chosen}
                  aria-label={`${t(choice)}: ${name}`}
                  onClick={() => onChange(choosePriority(priorities, keys, key, index + 1))}
                  className={`size-12 shrink-0 rounded-2xl font-bold ${chosen ? "bg-accent text-on-accent" : "bg-background"}`}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>
        ))}
    </section>
  );
}

const chip = "inline-flex items-center gap-1.5 rounded-full py-0.5 text-[13px] font-semibold";

// The suppliers of a product, first choice first. The number is the place in
// the order, so a removed supplier leaves no gap.
export function SupplierLabels({ copies }: { copies: CatalogProduct[] }) {
  const { t } = useText();
  const { kitchen } = useOrders();
  const ranked = copies.length > 1 && copies.some((copy) => copy.priority);

  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {copies.map((copy, index) => {
        const name = kitchen.supplier(copy.supplier)?.name;
        const price = copies.length > 1 && kitchen.lastPrice(copy);
        const first = ranked && index === 0;
        return (
          <span
            key={copy.id}
            className={`${chip} pr-2.5 ${ranked && copy.priority ? "pl-0.5" : "pl-2.5"} ${first ? "bg-accent-soft text-accent" : "bg-background text-muted"}`}
          >
            {ranked && copy.priority && (
              <b className={`grid size-5 place-items-center rounded-full ${first ? "bg-accent text-on-accent" : "bg-surface text-foreground"}`}>
                {index + 1}
              </b>
            )}
            {name}
            {price && ` ${unitPrice(price.price)}`}
          </span>
        );
      })}
      {copies.length > 1 && !ranked && (
        <span className="text-[13px] font-semibold text-accent">{t({ bg: "Задай приоритет", en: "Set a priority" })}</span>
      )}
    </span>
  );
}
