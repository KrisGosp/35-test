"use client";

// Only the goods and quantities of a scanned invoice, compared with photos of the delivery.
import { useState } from "react";
import { useText } from "@/lib/i18n";
import { useOrders } from "./context";
import { quantity, round, unitName } from "./format";
import { Icon, type IconName } from "./icons";
import { PhotoButtons, usePhotos } from "./photo-buttons";
import { useSaveInvoice, withSupplier } from "./save-invoice";
import { scanGoods, scanProblem } from "./scan";
import type { Invoice, InvoiceLine } from "./types";
import { card, ConfirmButton, field, heading, Labelled, NumberInput, primary, Problem, soft } from "./ui";
import { changeDraft, type InvoiceDraft } from "./use-draft";

const LOOKS: Record<"ok" | "no" | "weigh" | "new", { icon: IconName; style: string }> = {
  ok: { icon: "check", style: "bg-accent text-on-accent" },
  no: { icon: "x", style: "bg-danger text-background" },
  weigh: { icon: "warn", style: "bg-[light-dark(#ffe9a8,#4a3a08)] text-[light-dark(#6a4a00,#ffd84d)]" },
  new: { icon: "pack", style: "bg-background text-muted" },
};

const open = (line: InvoiceLine) => !line.service && !line.check?.byHand && line.check?.state !== "ok";

export function GoodsScreen({ draft, onSaved }: { draft: InvoiceDraft; onSaved: (invoice: Invoice) => void }) {
  const { t } = useText();
  const { kitchen } = useOrders();
  const source = usePhotos();
  const { save, saving, problem } = useSaveInvoice(draft, onSaved);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [warned, setWarned] = useState(false);

  const goods = draft.lines.filter((line) => !line.service);
  const compared = goods.some((line) => line.check);
  const left = goods.filter(open);
  const count = (test: (line: InvoiceLine) => boolean) => goods.filter(test).length;
  const unchecked = left.filter((line) => line.check?.state === "no").length;
  const toWeigh = left.filter((line) => line.check?.state === "weigh").length;
  const short = count((line) => line.check?.byHand === true && line.check.state === "no");
  const summary = [
    unchecked > 0 && `${t({ bg: "За проверка", en: "To check" })}: ${unchecked}`,
    toWeigh > 0 && `${t({ bg: "За теглене", en: "To weigh" })}: ${toWeigh}`,
    left.length - unchecked - toWeigh > 0 && `${t({ bg: "Още не са сравнени", en: "Not compared yet" })}: ${left.length - unchecked - toWeigh}`,
    short > 0 && `${t({ bg: "С липса", en: "Missing goods" })}: ${short}`,
  ].filter((text) => typeof text === "string");

  function change(update: Partial<InvoiceDraft>) {
    setWarned(false);
    changeDraft(({ invoice }) => ({ invoice: invoice && { ...invoice, ...update } }));
  }
  const changeLine = (line: InvoiceLine, update: Partial<InvoiceLine>) =>
    change({ lines: draft.lines.map((item) => (item === line ? { ...item, ...update } : item)) });

  function arrived(line: InvoiceLine, got: number | null) {
    const missing = line.qty != null && got != null && got < line.qty ? round(line.qty - got, 3) : 0;
    changeLine(line, {
      got,
      check: missing
        ? { state: "no", byHand: true, why: { bg: `Липсват ${quantity(missing)} ${line.unit}`, en: `Missing ${quantity(missing)}` } }
        : { state: "ok", byHand: true, why: { bg: "Проверено от теб", en: "Checked by you" } },
    });
  }

  async function compare() {
    setBusy(true);
    setFailure("");
    try {
      change(await scanGoods(source.photos, source.passcode, draft));
      window.scrollTo({ top: 0 });
    } catch (error) {
      source.failed(error);
      setFailure(t(scanProblem(error)));
    }
    setBusy(false);
  }

  return (
    <div className="grid gap-4">
      <h2 className={heading}>{t({ bg: "Провери стоката", en: "Check the goods" })}</h2>
      <div role="status" className="grid gap-2 rounded-3xl bg-[light-dark(#0b5a53,#12403b)] p-5 text-white">
        <p className="text-4xl font-extrabold">
          {compared
            ? t({ bg: `${count((line) => line.check?.state === "ok")} от ${goods.length}`, en: `${count((line) => line.check?.state === "ok")} of ${goods.length}` })
            : `${goods.length} ${goods.length === 1 ? t({ bg: "продукт", en: "product" }) : t({ bg: "продукта", en: "products" })}`}
        </p>
        <p>
          {!compared
            ? t({ bg: "Снимай стоката, за да я сравня с фактурата.", en: "Take photos of the goods to compare them with the invoice." })
            : summary.join(". ") || t({ bg: "Всичко по фактурата е тук.", en: "Everything on the invoice is here." })}
        </p>
      </div>

      <PhotoButtons
        source={source}
        label={t({ bg: "Снимай", en: "Take photo" })}
        action={t({ bg: "Сравни с фактурата", en: "Compare with the invoice" })}
        busy={busy}
        onScan={compare}
      />
      <Problem>{failure}</Problem>
      <p className="text-sm text-muted">
        {t({ bg: "Етикетите да се виждат и нищо да не е скрито отзад.", en: "Keep the labels visible, with nothing hidden behind." })}
      </p>

      <div className={`${card} py-1`}>
        {goods.map((line, index) => (
          <GoodsRow
            key={index}
            line={line}
            disabled={busy}
            onArrived={(got) => arrived(line, got)}
            onDoubt={() => changeLine(line, { check: { state: "no", why: { bg: "Отбелязано за проверка", en: "Marked to check" } } })}
          />
        ))}
      </div>
      {draft.extra && draft.extra.length > 0 && (
        <p className={card}>
          {t({ bg: "На снимките има и стока, която не намирам във фактурата", en: "Goods in the photos that are not on the invoice" })}:{" "}
          {draft.extra.join(", ")}.
        </p>
      )}

      <Labelled label={t({ bg: "Фирма", en: "Supplier" })}>
        <select value={draft.supplier} onChange={(event) => change(withSupplier(draft, event.target.value, kitchen))} className={field}>
          {!kitchen.supplier(draft.supplier) && (
            <option value={draft.supplier}>
              {draft.newSupplier ? `${t({ bg: "Нова", en: "New" })}: ${draft.newSupplier}` : t({ bg: "Избери", en: "Choose" })}
            </option>
          )}
          {kitchen.suppliers.map((item) => (
            <option key={item.key} value={item.key}>
              {item.name}
            </option>
          ))}
        </select>
      </Labelled>
      <button type="button" className={soft} disabled={busy} onClick={() => change({ view: undefined })}>
        {t({ bg: "Цени и подробности", en: "Prices and details" })}
      </button>
      <Problem>{problem}</Problem>
      <button
        type="button"
        className={primary}
        disabled={saving || busy}
        onClick={() => (compared && left.length && !warned ? setWarned(true) : save())}
      >
        {warned
          ? t({ bg: `Непроверени: ${left.length}. Запази въпреки това`, en: `Not checked: ${left.length}. Save anyway` })
          : t({ bg: "Запази фактурата", en: "Save the invoice" })}
      </button>
      <ConfirmButton onConfirm={() => changeDraft({ invoice: null })}>{t({ bg: "Откажи", en: "Discard" })}</ConfirmButton>
    </div>
  );
}

function GoodsRow({ line, disabled, onArrived, onDoubt }: {
  line: InvoiceLine;
  disabled: boolean;
  onArrived: (got: number | null) => void;
  onDoubt: () => void;
}) {
  const { t, lang } = useText();
  const [typed, setTyped] = useState<number | null>(null);
  const state = line.check?.state;
  const look = LOOKS[state ?? "new"];
  const unit = unitName(line.unit, lang);

  return (
    <div className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-line py-3 last:border-b-0">
      <button
        type="button"
        disabled={disabled}
        aria-label={`${line.name}: ${
          state === "ok"
            ? t({ bg: "всичко е тук", en: "all here" })
            : state === "no"
              ? t({ bg: "за проверка", en: "to check" })
              : state === "weigh"
                ? t({ bg: "за теглене", en: "to weigh" })
                : t({ bg: "не е проверено", en: "not checked" })
        }`}
        onClick={() => (state === "ok" ? onDoubt() : onArrived(line.qty))}
        className={`grid size-12 place-items-center rounded-2xl ${look.style}`}
      >
        <Icon name={look.icon} />
      </button>
      <span className="min-w-0">
        <b className="block leading-snug break-words">{line.name}</b>
        {line.printed && line.printed !== line.name && <span className="block text-sm break-words text-muted">{line.printed}</span>}
        {line.check && <span className={`block text-sm ${state === "no" ? "font-bold text-danger" : "text-muted"}`}>{t(line.check.why)}</span>}
      </span>
      <b className="text-lg whitespace-nowrap">{line.qty == null ? "?" : `${quantity(line.qty)} ${unit}`}</b>
      {(state === "no" || state === "weigh") && !disabled && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (typed != null) onArrived(typed);
          }}
          className="col-span-2 col-start-2 flex flex-wrap items-center gap-2"
        >
          <button type="button" className={soft} onClick={() => onArrived(line.qty)}>
            {t({ bg: "Всичко е тук", en: "All here" })}
          </button>
          <NumberInput
            value={typed}
            onChange={setTyped}
            label={`${t({ bg: "Дошло", en: "Delivered" })}: ${line.name}`}
            placeholder={t({ bg: "Дошло", en: "Came" })}
            className={`${field} w-24!`}
          />
          {typed != null && (
            <button type="submit" className={soft}>
              {t({ bg: "Запиши", en: "Set" })}
            </button>
          )}
        </form>
      )}
    </div>
  );
}
