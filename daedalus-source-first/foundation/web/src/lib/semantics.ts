// Semantic compatibility gate.
//
// A verified component's *visual capability* is not its *domain assumption*: a kaiten belt and an
// orbit showcase are food experiences, while a product grid is domain-neutral. The M1/M2 adapters
// mapped any catalogue row into any experience, which is why a pottery catalogue appeared as
// "chef dishes". This module makes the assumption explicit and checkable.

export type DomainTag = "food" | "homeware" | "fashion" | "art" | "editorial" | "community" | "unknown";

export interface DomainRequirement {
  /** Domains the component's design assumes. */
  accepts: DomainTag[];
  /** Why the component is domain-bound (documented, not inferred at runtime). */
  rationale: string;
}

/** Explicit, reviewable domain assumptions for domain-bound components. */
export const COMPONENT_DOMAINS: Record<string, DomainRequirement> = {
  "block.sushi-conveyor": {
    accepts: ["food"],
    rationale: "A kaiten belt presents plates, prices per plate and a dish dialog; non-food records read as nonsense.",
  },
  "block.dish-orbit-carousel": {
    accepts: ["food"],
    rationale: "The card is a dish card (chef, kitchen, rating, likes, ingredients) behind a plate photo.",
  },
  "block.product-catalogue": {
    accepts: ["food", "homeware", "fashion", "art"],
    rationale: "A generic product grid: domain-neutral apart from needing sellable items.",
  },
  "block.analytics-metrics": { accepts: ["editorial", "community", "homeware", "food", "fashion", "art"], rationale: "Metrics are domain-neutral." },
  "block.chat-thread": { accepts: ["community", "editorial", "homeware", "food", "fashion", "art"], rationale: "Conversation is domain-neutral." },
};

const FOOD = /(nigiri|sushi|roll|ramen|steak|salmon|tuna|edamame|mochi|rice|noodle|soup|salad|dish|chef|kitchen|menu)/i;
const HOMEWARE = /(mug|bowl|apron|clay|rib|tool|wheel|tableware|studio|ceramic|pottery|vase|plate set)/i;
const FASHION = /(shoe|sneaker|jacket|dress|shirt|trouser|bag|wear|apparel)/i;
const ART = /(print|poster|canvas|painting|artwork)/i;

/** Classify a record by its text. Deterministic; returns "unknown" rather than guessing. */
export function inferDomain(record: { name?: string; category?: string; description?: string }): DomainTag {
  const text = `${record.name ?? ""} ${record.category ?? ""} ${record.description ?? ""}`;
  if (FOOD.test(text)) return "food";
  if (HOMEWARE.test(text)) return "homeware";
  if (FASHION.test(text)) return "fashion";
  if (ART.test(text)) return "art";
  return "unknown";
}

export interface CompatibilityRow {
  id: string | number;
  name: string;
  category?: string;
  description?: string;
}

export interface CompatibilityResult {
  component: string;
  requirement: DomainRequirement | null;
  accepted: { id: string | number; name: string; domain: DomainTag }[];
  rejected: { id: string | number; name: string; domain: DomainTag; reason: string }[];
  ok: boolean;
  /** Short verdict for UI/telemetry. */
  verdict: string;
}

/**
 * Check a dataset against a component's declared domain assumptions.
 * A component with no declared requirement accepts everything (documented default).
 */
export function checkCompatibility(componentId: string, rows: CompatibilityRow[]): CompatibilityResult {
  const requirement = COMPONENT_DOMAINS[componentId] ?? null;
  if (!requirement) {
    return {
      component: componentId,
      requirement: null,
      accepted: rows.map((row) => ({ id: row.id, name: row.name, domain: inferDomain(row) })),
      rejected: [],
      ok: true,
      verdict: "no domain requirement declared",
    };
  }
  const accepted: CompatibilityResult["accepted"] = [];
  const rejected: CompatibilityResult["rejected"] = [];
  for (const row of rows) {
    const domain = inferDomain(row);
    if (requirement.accepts.includes(domain)) accepted.push({ id: row.id, name: row.name, domain });
    else rejected.push({ id: row.id, name: row.name, domain, reason: `${componentId} accepts ${requirement.accepts.join("/")}, row is ${domain}` });
  }
  return {
    component: componentId,
    requirement,
    accepted,
    rejected,
    ok: rejected.length === 0,
    verdict: rejected.length === 0 ? `all ${rows.length} rows compatible` : `${rejected.length}/${rows.length} rows incompatible`,
  };
}
