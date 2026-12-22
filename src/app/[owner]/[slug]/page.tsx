import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { WidgetBoundary } from "@/components/widget-boundary";
import { getText } from "@/lib/server-lang";
import { getOwner, getWidget } from "@/widgets/registry";

export default async function WidgetPage({ params }: PageProps<"/[owner]/[slug]">) {
  const { owner, slug } = await params;
  const widget = getWidget(owner, slug);
  if (!widget) notFound();

  const { t } = await getText();

  return (
    <>
      <BackLink href={`/${owner}`} label={getOwner(owner)!.name} />
      <h1 className="mt-2 mb-6 text-2xl font-bold">{t(widget.name)}</h1>
      <WidgetBoundary>
        <widget.Component />
      </WidgetBoundary>
    </>
  );
}
