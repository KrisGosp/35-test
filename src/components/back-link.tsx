import Link from "next/link";

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="-ml-2 inline-flex h-11 items-center gap-2 rounded-lg px-2 font-medium text-accent hover:underline"
    >
      <span aria-hidden="true">←</span>
      {label}
    </Link>
  );
}
