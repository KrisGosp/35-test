import { geshWidgets } from "./gesh";
import { krisWidgets } from "./kris";
import type { Widget } from "./types";

export type Owner = "kris" | "gesh";

export const owners: Record<Owner, { name: string; widgets: Widget[] }> = {
  kris: { name: "Kris", widgets: krisWidgets },
  gesh: { name: "Gesh", widgets: geshWidgets },
};

export function getOwner(owner: string) {
  return Object.hasOwn(owners, owner) ? owners[owner as Owner] : undefined;
}

export function getWidget(owner: string, slug: string) {
  return getOwner(owner)?.widgets.find((widget) => widget.slug === slug);
}
