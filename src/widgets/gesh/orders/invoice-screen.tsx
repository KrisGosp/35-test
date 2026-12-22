"use client";

import { useState } from "react";
import { useText } from "@/lib/i18n";
import { useOrders } from "./context";
import { day, money, normalize, productCount, quantity, shortDate, unitName, unitPrice, UNITS } from "./format";
import { GoodsScreen } from "./goods-screen";
import { Icon, SupplierTile, Tile } from "./icons";
import { checkLine, complaint, invoiceMissing, invoiceTotal, lineIncrease, lineMissing, lineTotal, previousPrice } from "./invoice-math";
import { draftFromOrder } from "./order-screen";
import { PhotoButtons, usePhotos } from "./photo-buttons";
import { NEW, useSaveInvoice, withSupplier } from "./save-invoice";
import { scanInvoice, scanProblem, useScanReady } from "./scan";
import type { Invoice, InvoiceLine } from "./types";
import { card, ConfirmButton, copyText, field, heading, Labelled, listRow, NumberInput, primary, Problem, Sheet, soft } from "./ui";
import { changeDraft, useDraft, type InvoiceDraft } from "./use-draft";

const emptyLine: InvoiceLine = { product: "", name: "", unit: "кг", qty: null, got: null, price: null };

function changeInvoice(change: Partial<InvoiceDraft>) {
  changeDraft(({ invoice }) => ({ invoice: invoice && { ...invoice, ...change } }));
}

export function InvoiceScreen() {
  const { invoice } = useDraft();
  const [saved, setSaved] = useState<Invoice | null>(null);

  if (invoice?.view === "goods") return <GoodsScreen draft={invoice} onSaved={setSaved} />;
  if (invoice) return <InvoiceForm draft={invoice} onSaved={setSaved} />;
  if (saved) return <SavedNotice invoice={saved} onNext={() => setSaved(null)} />;
  return <StartInvoice />;
}

function StartInvoice() {
  const { t } = useText();
  const { kitchen, now } = useOrders();
  const waiting = kitchen.orders.filter((order) => order.status === "sent");
  const scan = useScanReady();
  const ready = scan === "on" || scan === "passcode";
  const source = usePhotos();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  async function read() {
    setBusy(true);
    setFailure("");
    try {
      const invoice = await scanInvoice(source.photos, source.passcode, kitchen);
      changeDraft({ invoice });
      window.scrollTo({ top: 0 });
    } catch (error) {
      source.failed(error);
      setFailure(t(scanProblem(error)));
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5">
      {ready && (
        <section className={`${card} grid justify-items-center gap-3 pt-7 text-center`}>
          <Tile hue={150}>
            <Icon name="camera" />
          </Tile>
          <h2 className={heading}>{t({ bg: "Снимай фактурата", en: "Take a photo of the invoice" })}</h2>
          <p className="text-muted">
            {t({
              bg: "Отгоре, на светло и без сгъвки. После снимаш стоката и я сравнявам с фактурата.",
              en: "From above, in good light, without folds. Then photos of the goods are compared with it.",
            })}
          </p>
          <PhotoButtons
            source={source}
            label={t({ bg: "Снимай", en: "Take photo" })}
            action={t({ bg: "Прочети фактурата", en: "Read the invoice" })}
            busy={busy}
            onScan={read}
          />
          <Problem>{failure}</Problem>
        </section>
      )}
      <section className={`${card} grid justify-items-center gap-3 pt-7 text-center`}>
        <Tile hue={150}>
          <Icon name="receipt" />
        </Tile>
        <h2 className={heading}>{ready ? t({ bg: "Или я въведи на ръка", en: "Or enter it by hand" }) : t({ bg: "Въведи фактура", en: "Enter an invoice" })}</h2>
        <p className="text-muted">
          {t({
            bg: "Избери заявката, която е дошла, и попълни цените и какво си претеглил. Разликите се показват веднага.",
            en: "Choose the order that arrived, then fill in the prices and what you weighed. Differences show at once.",
          })}
        </p>
        <button
          type="button"
          className={`${soft} w-full`}
          onClick={() =>
            changeDraft({
              invoice: { supplier: kitchen.suppliers[0]?.key ?? "", number: "", date: day(now), order: "", lines: [emptyLine] },
            })
          }
        >
          {t({ bg: "Фактура без заявка", en: "Invoice without an order" })}
        </button>
      </section>

      {waiting.length > 0 && (
        <section className="grid gap-3">
          <h2 className={heading}>{t({ bg: "Коя заявка дойде?", en: "Which order arrived?" })}</h2>
          <div className={`${card} py-1`}>
            {waiting.map((order) => (
              <button key={order.id} type="button" onClick={() => changeDraft({ invoice: draftFromOrder(order) })} className={listRow}>
                <SupplierTile name={order.supplierName} />
                <span className="min-w-0 flex-1">
                  <b className="block break-words">{order.supplierName}</b>
                  <span className="text-sm text-muted">
                    {t({ bg: "за", en: "for" })} {shortDate(order.due)}, {t(productCount(order.lines.length))}
                  </span>
                </span>
                <Icon name="right" className="size-4 text-muted" />
              </button>
            ))}
          </div>
        </section>
      )}

      <p className="text-sm text-muted">
        {t({
          bg: "Сайтът е отворен за всеки, който има линка. Не въвеждай истински цени, докато няма парола.",
          en: "Anyone with the link can open this site. Do not enter real prices until it has a passcode.",
        })}
      </p>
    </div>
  );
}

function InvoiceForm({ draft, onSaved }: { draft: InvoiceDraft; onSaved: (invoice: Invoice) => void }) {
  const { t } = useText();
  const { kitchen } = useOrders();
  const { save, saving, problem } = useSaveInvoice(draft, onSaved);

  const id = draft.id ?? NEW;
  const supplier = kitchen.supplier(draft.supplier);
  const order = kitchen.orders.find((item) => item.id === draft.order);
  const orders = kitchen.orders.filter(
    (item) => item.id === draft.order || (item.status === "sent" && item.supplier === draft.supplier),
  );
  const total = invoiceTotal(draft);
  const missing = invoiceMissing(draft);
  const increase = draft.lines.reduce(
    (sum, line) => sum + lineIncrease(line, previousPrice(kitchen.history(line.product), id, draft.date, line.unit)),
    0,
  );
  const absent = order?.lines.filter((item) => !draft.lines.some((line) => line.product === item.product)) ?? [];
  const unfinished = draft.lines.filter((line) => line.name.trim() && (line.qty == null || (line.price == null && !line.noPrice))).length;
  const duplicate = kitchen.invoices.find(
    (item) => item.id !== draft.id && item.supplier === draft.supplier && draft.number && normalize(item.number) === normalize(draft.number),
  );
  const summary = [
    duplicate && t({ bg: "Фактура с този номер вече е въведена.", en: "An invoice with this number is already entered." }),
    unfinished > 0 && t({ bg: `Непопълнени редове: ${unfinished}.`, en: `Unfinished lines: ${unfinished}.` }),
    increase > 0.005 && `${t({ bg: "Поскъпване спрямо последните цени", en: "Up on the last prices" })}: ${money(increase)}.`,
    increase < -0.005 && `${t({ bg: "По-евтино спрямо последните цени", en: "Down on the last prices" })}: ${money(-increase)}.`,
    missing > 0.005 && `${t({ bg: "Фактурирано, но недошло", en: "Invoiced, not delivered" })}: ${money(missing)}.`,
    absent.length > 0 && `${t({ bg: "Поръчано, но го няма", en: "Ordered, but not here" })}: ${absent.map((item) => item.name).join(", ")}.`,
  ].filter((text) => typeof text === "string");

  function changeLine(index: number, change: Partial<InvoiceLine>) {
    // A changed quantity has to be compared again.
    const checked = "qty" in change || "got" in change ? { check: undefined } : {};
    changeInvoice({ lines: draft.lines.map((line, at) => (at === index ? { ...line, ...change, ...checked } : line)) });
  }

  // Typing the name of a known product connects the line with its price history.
  function rename(index: number, name: string) {
    const product = kitchen.productsOf(draft.supplier).find((item) => normalize(item.name) === normalize(name));
    changeLine(index, product ? { name, product: product.id, unit: product.unit } : { name, product: "" });
  }

  return (
    <div className="grid gap-4">
      {draft.lines.some((line) => line.printed) && (
        <button type="button" className={soft} onClick={() => changeInvoice({ view: "goods" })}>
          <Icon name="camera" />
          {t({ bg: "Към стоката", en: "Back to the goods" })}
        </button>
      )}
      <h2 className={heading}>{t({ bg: "Провери и запази", en: "Check and save" })}</h2>
      <div role="status" className="grid gap-2 rounded-3xl bg-[light-dark(#0b5a53,#12403b)] p-5 text-white">
        <p className="text-4xl font-extrabold">{money(total)}</p>
        {summary.length ? (
          <ul className="grid list-disc gap-1 pl-5">
            {summary.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        ) : (
          <p>{t({ bg: "Няма разлики в цени и количества.", en: "No differences in prices or quantities." })}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Labelled label={t({ bg: "Фирма", en: "Supplier" })}>
          <select
            value={draft.supplier}
            onChange={(event) =>
              changeInvoice(withSupplier(draft, event.target.value, kitchen))
            }
            className={field}
          >
            {!supplier && <option value={draft.supplier}>{draft.newSupplier || t({ bg: "Избери", en: "Choose" })}</option>}
            {kitchen.suppliers.map((item) => (
              <option key={item.key} value={item.key}>
                {item.name}
              </option>
            ))}
          </select>
        </Labelled>
        <Labelled label={t({ bg: "Заявка", en: "Order" })}>
          <select value={draft.order} onChange={(event) => changeInvoice({ order: event.target.value })} className={field}>
            <option value="">{t({ bg: "Без заявка", en: "No order" })}</option>
            {orders.map((item) => (
              <option key={item.id} value={item.id}>
                {t({ bg: "за", en: "for" })} {shortDate(item.due)}
              </option>
            ))}
          </select>
        </Labelled>
        <Labelled label={t({ bg: "Номер", en: "Number" })}>
          <input value={draft.number} onChange={(event) => changeInvoice({ number: event.target.value })} maxLength={40} className={field} />
        </Labelled>
        <Labelled label={t({ bg: "Дата", en: "Date" })}>
          <input
            type="date"
            value={draft.date}
            onChange={(event) => event.target.value && changeInvoice({ date: event.target.value })}
            className={field}
          />
        </Labelled>
      </div>
      <p className="text-sm text-muted">
        {t({
          bg: "Цените са без ДДС. В „Дошло“ впиши каквото реално си претеглил или преброил.",
          en: "Prices are without VAT. Under “Delivered” put what you really weighed or counted.",
        })}
      </p>

      <datalist id="orders-products">
        {kitchen.productsOf(draft.supplier).map((product) => (
          <option key={product.id} value={product.name} />
        ))}
      </datalist>
      {draft.lines.map((line, index) => (
        <LineCard
          key={index}
          line={line}
          number={index + 1}
          notes={line.name.trim() ? checkLine(line, kitchen.history(line.product), id, draft.date, order) : []}
          onRename={(name) => rename(index, name)}
          onChange={(change) => changeLine(index, change)}
          onRemove={() => changeInvoice({ lines: draft.lines.filter((_, at) => at !== index) })}
        />
      ))}

      <button type="button" className={soft} onClick={() => changeInvoice({ lines: [...draft.lines, emptyLine] })}>
        <Icon name="plus" />
        {t({ bg: "Добави ред", en: "Add a line" })}
      </button>
      <Problem>{problem}</Problem>
      <button type="button" className={primary} disabled={saving} onClick={save}>
        {t({ bg: "Запази фактурата", en: "Save the invoice" })}
      </button>
      <ConfirmButton onConfirm={() => changeDraft({ invoice: null })}>{t({ bg: "Откажи", en: "Discard" })}</ConfirmButton>
    </div>
  );
}

function LineCard({
  line,
  number,
  notes,
  onRename,
  onChange,
  onRemove,
}: {
  line: InvoiceLine;
  number: number;
  notes: ReturnType<typeof checkLine>;
  onRename: (name: string) => void;
  onChange: (change: Partial<InvoiceLine>) => void;
  onRemove: () => void;
}) {
  const { t, lang } = useText();
  const names = {
    qty: t({ bg: "Фактурирано", en: "Invoiced" }),
    got: t({ bg: "Дошло", en: "Delivered" }),
    price: t({ bg: "Цена, €", en: "Price, €" }),
  };

  return (
    <div className={`${card} grid gap-3`}>
      <input
        value={line.name}
        onChange={(event) => onRename(event.target.value)}
        list="orders-products"
        maxLength={80}
        aria-label={`${t({ bg: "Продукт на ред", en: "Product on line" })} ${number}`}
        placeholder={t({ bg: "Продукт", en: "Product" })}
        className={`${field} font-semibold`}
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Labelled label={names.qty}>
          <NumberInput
            value={line.qty}
            label={names.qty}
            className={field}
            // Until the goods are weighed, "delivered" follows the invoice.
            onChange={(qty) => onChange(line.got == null || line.got === line.qty ? { qty, got: qty } : { qty })}
          />
        </Labelled>
        <Labelled label={names.got}>
          <NumberInput value={line.got} label={names.got} className={field} onChange={(got) => onChange({ got })} />
        </Labelled>
        <Labelled label={t({ bg: "Мярка", en: "Unit" })}>
          <select value={line.unit} onChange={(event) => onChange({ unit: event.target.value })} className={field}>
            {UNITS.map((unit) => (
              <option key={unit} value={unit}>
                {unitName(unit, lang)}
              </option>
            ))}
          </select>
        </Labelled>
        <Labelled label={names.price}>
          <NumberInput value={line.price} label={names.price} className={field} onChange={(price) => onChange({ price })} />
        </Labelled>
      </div>
      {notes.length > 0 && (
        <ul className="grid gap-1.5">
          {notes.map((note) => (
            <li
              key={note.text.en}
              className={`rounded-xl px-3 py-2 font-medium ${note.level === "bad" ? "bg-danger/10 text-danger" : "bg-accent-soft text-accent"}`}
            >
              {t(note.text)}
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between">
        <button type="button" onClick={onRemove} className="min-h-11 font-bold text-danger">
          {t({ bg: "Махни реда", en: "Remove line" })}
        </button>
        <b>{money(lineTotal(line))}</b>
      </div>
    </div>
  );
}

function Complaint({ invoice }: { invoice: Invoice }) {
  const { t } = useText();
  const { kitchen, notify } = useOrders();
  const text = complaint(invoice, (line) => kitchen.history(line.product));
  if (!text) return <p>{t({ bg: "Няма разлики в цени и количества.", en: "No differences in prices or quantities." })}</p>;

  return (
    <>
      <p className="rounded-2xl bg-background p-4 break-words whitespace-pre-wrap select-text">{text}</p>
      <button
        type="button"
        className={primary}
        onClick={async () => {
          if (await copyText(text)) notify(t({ bg: "Копирано.", en: "Copied." }));
        }}
      >
        {t({ bg: "Копирай съобщението до фирмата", en: "Copy the message to the supplier" })}
      </button>
    </>
  );
}

function SavedNotice({ invoice, onNext }: { invoice: Invoice; onNext: () => void }) {
  const { t } = useText();
  const { kitchen } = useOrders();
  // The new invoice now has a real id, so its own price does not count as the previous one.
  const saved = kitchen.invoices.find(
    (item) => item.id === invoice.id || (item.supplier === invoice.supplier && item.date === invoice.date && item.number === invoice.number),
  );

  return (
    <div className="grid gap-4">
      <section className={`${card} grid gap-3`}>
        <h2 className={heading}>{t({ bg: "Фактурата е запазена", en: "The invoice is saved" })}</h2>
        <p>
          {invoice.supplierName}, {money(invoiceTotal(invoice))}
        </p>
        <Complaint invoice={saved ?? invoice} />
      </section>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={soft} onClick={onNext}>
          {t({ bg: "Още една", en: "One more" })}
        </button>
        <button type="button" className={soft} onClick={() => changeDraft({ tab: "today" })}>
          {t({ bg: "Към „Днес“", en: "Go to Today" })}
        </button>
      </div>
    </div>
  );
}

export function SavedInvoiceSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { t, lang } = useText();
  const { kitchen, notify } = useOrders();
  const draft = useDraft();
  const invoice = kitchen.invoices.find((item) => item.id === id);
  if (!invoice) return null;

  return (
    <Sheet title={`${invoice.supplierName}, ${shortDate(invoice.date)}`} onClose={onClose}>
      <p className="text-muted">
        {invoice.number && `№ ${invoice.number}, `}
        {money(invoiceTotal(invoice))} {t({ bg: "без ДДС", en: "without VAT" })}
      </p>
      <div>
        {invoice.lines.map((line, index) => (
          <div key={index} className={listRow}>
            <span className="min-w-0 flex-1">
              <b className="block break-words">{line.name}</b>
              <span className="text-sm text-muted">
                {quantity(line.got ?? line.qty ?? 0)} {unitName(line.unit, lang)}
                {line.price != null && ` × ${unitPrice(line.price)}`}
              </span>
              {lineMissing(line) > 0 && (
                <span className="block text-sm font-bold text-danger">
                  {t({ bg: "липсват", en: "missing" })} {quantity(lineMissing(line))} {unitName(line.unit, lang)}
                </span>
              )}
            </span>
            <b className="whitespace-nowrap">{money(lineTotal(line))}</b>
          </div>
        ))}
      </div>
      <Complaint invoice={invoice} />
      <button
        type="button"
        className={soft}
        onClick={() => {
          if (draft.invoice) notify(t({ bg: "Първо довърши започнатата фактура.", en: "Finish the open invoice first." }));
          else {
            const { supplier, number, date, order, lines } = invoice;
            changeDraft({ invoice: { id, supplier, number, date, order, lines } });
          }
          changeDraft({ tab: "invoice" });
          onClose();
        }}
      >
        {t({ bg: "Поправи", en: "Correct" })}
      </button>
      <ConfirmButton
        onConfirm={async () => {
          if (await kitchen.removeInvoice(id)) onClose();
        }}
      >
        {t({ bg: "Изтрий фактурата", en: "Delete the invoice" })}
      </ConfirmButton>
    </Sheet>
  );
}
