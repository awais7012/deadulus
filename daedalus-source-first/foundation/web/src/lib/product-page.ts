// Type boundary between the model-authored product-page content module and the controller-authored page.
export interface ProductPageContent {
  /** Brand shown in the controller-owned header. */
  brand: string;
  /** Small line above the page heading. */
  eyebrow: string;
  /** Page heading (the hero keeps its own product title). */
  heading: string;
  /** One short paragraph introducing the page. */
  intro: string;
  /** Spec rows rendered by the controller as a definition list. */
  details: { label: string; value: string }[];
  /** Honest footnote about the data source, rendered under the page. */
  note: string;
}
