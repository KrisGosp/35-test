import type { ComponentType } from "react";

export type Text = { bg: string; en: string };

export type Widget = {
  slug: string; // lowercase letters, digits and hyphens
  name: Text;
  description: Text;
  Component: ComponentType;
};
