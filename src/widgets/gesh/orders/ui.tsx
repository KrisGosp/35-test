"use client";

// Building blocks shared by the screens of this widget.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useText } from "@/lib/i18n";
import { inputNumber, parseNumber } from "./format";
import { Icon } from "./icons";

const button =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 py-2 font-bold transition active:scale-[.98] disabled:opacity-50";
export const primary = `${button} bg-accent text-on-accent`;
export const soft = `${button} bg-accent-soft text-accent`;
export const danger = `${button} bg-danger/10 text-danger`;
export const card = "rounded-3xl bg-surface p-4 shadow-sm";
export const field =
  "min-h-12 w-full min-w-0 rounded-2xl border border-line bg-background px-4 py-2 text-base placeholder:text-muted";
export const heading = "text-xl font-bold";
export const listRow = "flex min-h-16 w-full items-center gap-3 border-b border-line py-3 text-left last:border-b-0";

export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 text-sm font-medium text-muted">
      {label}
      <span className="mt-1.5 block text-base font-normal text-foreground">{children}</span>
    </label>
  );
}

// Slides up from the bottom on a phone, opens in the middle on a computer.
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useText();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
      className="m-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-3xl bg-surface text-foreground backdrop:bg-black/50 max-sm:mb-0 max-sm:max-w-full max-sm:rounded-b-none"
    >
      <div className="grid gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 pt-1.5 text-2xl font-extrabold break-words">{title}</h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label={t({ bg: "Затвори", en: "Close" })}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-background"
          >
            <Icon name="x" className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

// Asks once more before it does something that cannot be undone.
export function ConfirmButton({ children, ask, onConfirm }: { children: ReactNode; ask?: string; onConfirm: () => void }) {
  const { t } = useText();
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(false), 4000);
    return () => clearTimeout(timer);
  }, [asking]);

  return (
    <button
      type="button"
      className={danger}
      onClick={() => {
        setAsking(!asking);
        if (asking) onConfirm();
      }}
    >
      {asking ? (ask ?? t({ bg: "Сигурно ли е? Натисни пак", en: "Are you sure? Tap again" })) : children}
    </button>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 font-semibold text-danger">
      {children}
    </p>
  ) : null;
}

// Keeps what is being typed ("0," on the way to "0,5") while the saved value is a number.
export function NumberInput({
  value,
  onChange,
  label,
  className,
  placeholder,
}: {
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  label: string;
  className: string;
  placeholder?: string;
}) {
  const [text, setText] = useState(inputNumber(value));
  const typed = parseNumber(text);
  const same = typed === (value ?? null) || (!typed && !value);

  return (
    <input
      value={same ? text : inputNumber(value)}
      onChange={(event) => {
        setText(event.target.value);
        onChange(parseNumber(event.target.value));
      }}
      onFocus={(event) => event.target.select()}
      inputMode="decimal"
      enterKeyHint="next"
      autoComplete="off"
      maxLength={9}
      aria-label={label}
      placeholder={placeholder}
      className={className}
    />
  );
}

export function Bar({ label, value, share }: { label: string; value: string; share: number }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 py-2">
      <span className="break-words">{label}</span>
      <b>{value}</b>
      <span className="col-span-2 h-2.5 overflow-hidden rounded-full bg-background">
        <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.round(share * 100)}%` }} />
      </span>
    </div>
  );
}

export function copyText(text: string) {
  return navigator.clipboard.writeText(text).then(
    () => true,
    () => false,
  );
}
