// CONTROLLER-AUTHORED TEMPLATE SECTION (not model output, not a registry release).
// It exists to prove the section mechanism and to act as the shape every adapted section follows:
// a complete responsive region owning its own layout, rhythm, theme surface and slots.
import type { SectionSlots } from "@/sections/types";
import { SECTION_RHYTHM, SECTION_SHELL, SECTION_THEME, type SectionTheme } from "@/sections/types";
import { cn } from "@/lib/utils";

export interface EditorialBandProps extends SectionSlots {
  variant?: "split" | "band";
}

/** An editorial band: eyebrow, heading, lede, optional media, optional actions. */
export function EditorialBand({
  variant = "split",
  eyebrow,
  heading,
  lede,
  body,
  media,
  branding,
  actions,
  theme = "default",
  className,
}: EditorialBandProps) {
  const surface = SECTION_THEME[(theme ?? "default") as SectionTheme];
  const focal = media?.focal ? `${media.focal[0] * 100}% ${media.focal[1] * 100}%` : "50% 50%";
  const split = variant === "split" && media;

  return (
    <section data-section="editorial-band" data-variant={variant} className={cn(surface, className)}>
      <div className={cn(SECTION_SHELL, SECTION_RHYTHM)}>
        <div
          className={cn(
            "grid items-center gap-10",
            split ? "md:grid-cols-2" : "max-w-3xl",
          )}
        >
          <div className="space-y-4">
            {branding && (
              <div className="flex items-center gap-3">
                {branding.mark}
                <span className="text-sm font-semibold tracking-wide">{branding.name}</span>
              </div>
            )}
            {eyebrow && (
              <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">{eyebrow}</p>
            )}
            {heading && (
              <h2 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl">{heading}</h2>
            )}
            {lede && <p className="max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">{lede}</p>}
            {body}
            {actions && <div className="flex flex-wrap items-center gap-3 pt-2">{actions}</div>}
          </div>

          {media && (
            <figure className={cn("overflow-hidden rounded-2xl border border-border bg-card", !split && "mt-8")}>
              <img
                src={media.src}
                alt={media.alt}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
                style={{ objectPosition: focal }}
              />
              {media.credit && (
                <figcaption className="px-4 py-2 text-xs text-muted-foreground">{media.credit}</figcaption>
              )}
            </figure>
          )}
        </div>
      </div>
    </section>
  );
}
