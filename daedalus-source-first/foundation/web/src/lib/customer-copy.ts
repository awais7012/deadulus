// Controller-owned guard for customer-facing copy. Model-authored strings must never assert stock,
// purchase, fulfilment, materials, manufacturing origin, ratings or reviews. Rejected copy is withheld
// from the customer view and preserved for the development inspector instead.
export const CLAIM_PATTERNS: { label: string; pattern: RegExp }[] = [
  { label: "purchase", pattern: /\b(order now|buy now|add to cart|checkout|shop now|pre-?order)\b/i },
  { label: "fulfilment", pattern: /\b(free shipping|shipping|delivery|ships? (in|within)|returns?|warranty)\b/i },
  { label: "availability", pattern: /\b(in stock|sold out|available (in|now)|limited (edition )?stock|select sizes|selected sizes)\b/i },
  { label: "materials", pattern: /\b(genuine|premium )?(leather|suede|mesh|knit|cotton|wool|silk|recycled)\b/i },
  { label: "origin", pattern: /\b(hand-?made|handcrafted|crafted in|made in|imported from|designed in)\b/i },
  { label: "ratings", pattern: /\b(\d(\.\d)?\s*(out of|\/)\s*5|rated\s*\d|\d+\s*reviews?)\b/i },
  { label: "numbers", pattern: /\b\d{2,}\s*(units|pairs|pieces|customers|orders)\b/i },
];

export interface CopyReview {
  text: string;
  withheld: boolean;
  reasons: string[];
}

export function reviewCopy(value: string): CopyReview {
  const reasons = CLAIM_PATTERNS.filter((entry) => entry.pattern.test(value)).map((entry) => entry.label);
  return { text: reasons.length ? "" : value, withheld: reasons.length > 0, reasons };
}

export function reviewDetails(rows: { label: string; value: string }[]) {
  const kept: { label: string; value: string }[] = [];
  const withheld: { label: string; value: string; reasons: string[] }[] = [];
  for (const row of rows) {
    const review = reviewCopy(row.value);
    const labelReview = reviewCopy(row.label);
    if (review.withheld || labelReview.withheld) withheld.push({ ...row, reasons: [...new Set([...review.reasons, ...labelReview.reasons])] });
    else kept.push(row);
  }
  return { kept, withheld };
}
