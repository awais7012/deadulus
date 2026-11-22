// Section contract (Phase 3). A *section* is a complete, responsive, slot-driven page region —
// unlike a component/widget, it owns its layout, spacing and theme surface. The controller selects a
// section, supplies the verified imports and binds these slots; the model only fills content/events.
import type { ReactNode } from "react";

/** Theme surface a section renders on. Sections must stay legible on any of these. */
export type SectionTheme = "default" | "muted" | "card" | "primary";

export interface SectionMedia {
  /** Must be a local path under /media (external URLs are rejected by the section validator). */
  src: string;
  /** Required unless the image is purely decorative (then pass ""). */
  alt: string;
  /** Provenance / attribution line for art-direction review. */
  credit?: string;
  /** Focal point as fractions of the image (0–1); sections use it for object-position. */
  focal?: [number, number];
}

export interface SectionBranding {
  name: string;
  tagline?: string;
  /** Optional mark (logo node) supplied by the controller. */
  mark?: ReactNode;
}

export interface SectionLink {
  label: string;
  href: string;
}

/** Event slot: callbacks the controller wires to verified components. */
export interface SectionEvents {
  onPrimary?: () => void;
  onSecondary?: () => void;
  onLink?: (href: string) => void;
}

export interface SectionSlots {
  /** Content. */
  eyebrow?: ReactNode;
  heading?: ReactNode;
  lede?: ReactNode;
  body?: ReactNode;
  /** Branding. */
  branding?: SectionBranding;
  /** Images / art direction. */
  media?: SectionMedia;
  /** Theme surface. */
  theme?: SectionTheme;
  /** Navigation / footer links. */
  links?: SectionLink[];
  /** Actions (usually a verified CTA component supplied by the controller). */
  actions?: ReactNode;
  /** Events. */
  events?: SectionEvents;
  /** Layout escape hatch. Sections must remain coherent when this is absent. */
  className?: string;
}

export interface SectionDefinition {
  slug: string;
  /** hero | nav | editorial | gallery | menu | cta | footer | … */
  kind: string;
  /** Layout variants the section supports (e.g. ["split", "band"]). */
  variants: string[];
  /** Layout slots this section actually consumes; validated against section.json. */
  slots: (keyof SectionSlots)[];
  Component: (props: SectionSlots) => ReactNode;
}

export function defineSection(definition: SectionDefinition): SectionDefinition {
  return definition;
}

/** Shared surface + rhythm helpers so every section agrees on spacing and theme. */
export const SECTION_THEME: Record<SectionTheme, string> = {
  default: "bg-background text-foreground",
  muted: "bg-muted text-foreground",
  card: "bg-card text-card-foreground",
  primary: "bg-primary text-primary-foreground",
};

export const SECTION_RHYTHM = "py-16 md:py-24";
export const SECTION_SHELL = "container-shell";
