"use client";

import { useState } from "react";
import { useText } from "@/lib/i18n";
import { useOrders } from "./context";
import { normalize, parseUnit, productCount } from "./format";
import { field, primary, Problem, Sheet } from "./ui";
import type { ProductChange } from "./use-kitchen";

type Entry = { supplier: string; group: string; name: string; unit: string };

// Four columns, copied from Excel (tabs) or typed with semicolons.
function parseList(text: string): Entry[] {
  return text
    .split("\n")
    .map((line) => line.split(/[\t;]/).map((cell) => cell.trim()))
    .filter(([supplier, , name]) => supplier && name && !["фирма", "supplier"].includes(normalize(supplier)))
    .map(([supplier, group, name, unit = ""]) => ({
      supplier: supplier.slice(0, 60),
      group: group.slice(0, 40),
      name: name.slice(0, 80),
      unit: parseUnit(unit) ?? "бр",
    }));
}

export function ImportSheet({ onClose }: { onClose: () => void }) {
  const { t } = useText();
  const { kitchen, notify } = useOrders();
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const entries = parseList(text);

  async function save() {
    setSaving(true);
    setProblem("");
    const keys = new Map(kitchen.suppliers.map((supplier) => [normalize(supplier.name), supplier.key]));
    let order = Math.max(0, ...kitchen.suppliers.map((supplier) => supplier.order));
    let saved = true;
    // One after another, so the suppliers keep the order of the list.
    for (const { supplier } of entries) {
      if (!saved || keys.has(normalize(supplier))) continue;
      const key = await kitchen.addSupplier({ name: supplier, order: ++order });
      if (key) keys.set(normalize(supplier), key);
      else saved = false;
    }

    const last = Math.max(0, ...[...kitchen.products.values()].map((product) => product.order));
    const seen = new Set([...kitchen.products.values()].map((product) => `${product.supplier} ${normalize(product.name)}`));
    const changes: ProductChange[] = [];
    entries.forEach(({ supplier, group, name, unit }, index) => {
      const key = keys.get(normalize(supplier));
      const id = `${key} ${normalize(name)}`;
      if (!key || seen.has(id)) return; // a product that is already there stays as it is
      seen.add(id);
      changes.push({ supplier: key, product: { name, unit, group, order: last + index + 1 } });
    });
    if (saved) saved = await kitchen.saveProducts(changes);
    setSaving(false);
    // Trying again is safe: what was already saved is skipped.
    if (!saved) return setProblem(t({ bg: "Не се запази всичко. Изчакай минута и опитай пак.", en: "Not everything was saved. Wait a minute and try again." }));
    const added = productCount(changes.length);
    notify(t({ bg: `Добавени: ${added.bg}.`, en: `Added: ${added.en}.` }));
    onClose();
  }

  return (
    <Sheet title={t({ bg: "Постави списък", en: "Paste a list" })} onClose={onClose}>
      <p className="text-muted">
        {t({
          bg: "Четири колони: фирма, група, продукт, мярка. Копирай ги направо от Excel или ги раздели с точка и запетая.",
          en: "Four columns: supplier, group, product, unit. Copy them from Excel, or separate them with semicolons.",
        })}
      </p>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={8}
        aria-label={t({ bg: "Списък", en: "List" })}
        placeholder={"Метро; Зеленчуци; Домати; кг\nМетро; Млечни; Сметана; бр"}
        className={field}
      />
      <Problem>{problem}</Problem>
      <button type="button" className={primary} disabled={!entries.length || saving} onClick={save}>
        {saving
          ? t({ bg: "Запазвам…", en: "Saving…" })
          : `${t({ bg: "Добави", en: "Add" })}${entries.length ? `: ${t(productCount(entries.length))}` : ""}`}
      </button>
    </Sheet>
  );
}
