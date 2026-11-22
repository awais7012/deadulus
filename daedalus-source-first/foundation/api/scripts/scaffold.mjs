// Canonical generation scaffold. Imports and advertised component symbols are produced from the
// SAME source: the TS-derived component-manifest.json (frozen UI exports) plus parsed block/hook
// exports. A deterministic preflight verifies every advertised symbol is in scope before inference.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const API = join(here, "..");
const ROOT = join(API, "..", "..");
const WEB = join(ROOT, "foundation", "web");

const UI_MODULES = [
  "src/components/ui/alert.tsx",
  "src/components/ui/badge.tsx",
  "src/components/ui/button.tsx",
  "src/components/ui/card.tsx",
  "src/components/ui/input.tsx",
  "src/components/ui/skeleton.tsx",
];
const EXTRA_IMPORTS = {
  "react-router-dom": ["Link"],
  "sonner": ["toast"],
};
const HOOK_MODULE = "src/lib/blocks/hooks.ts";
const BLOCK_MODULES = {
  "block.product-catalogue": "src/components/blocks/product-catalogue.tsx",
  "block.magnetic-button": "src/components/blocks/magnetic-button.tsx",
};

const alias = (relPath) =>
  "@/" + relPath.replace(/^src\//, "").replace(/\.(tsx?|jsx?)$/, "");

const manifest = JSON.parse(readFileSync(join(WEB, "component-manifest.json"), "utf8"));
const manifestExports = new Map(manifest.components.map((c) => [c.path, c.exports]));

function parseExports(source) {
  const names = new Set();
  for (const match of source.matchAll(/export\s+(?:async\s+)?(?:function|const|class)\s+([A-Za-z0-9_]+)/g)) names.add(match[1]);
  for (const match of source.matchAll(/export\s+(?:type|interface)\s+([A-Za-z0-9_]+)/g)) names.add(match[1]);
  for (const block of source.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of block[1].split(",")) {
      const name = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop();
      if (/^[A-Za-z0-9_]+$/.test(name)) names.add(name);
    }
  }
  return [...names].sort();
}

function valueExports(source) {
  // Only value exports (functions/consts) are safe to import as runtime bindings.
  const names = new Set();
  for (const match of source.matchAll(/export\s+(?:async\s+)?(?:function|const|class)\s+([A-Za-z0-9_]+)/g)) names.add(match[1]);
  return [...names].sort();
}

const hooksSource = readFileSync(join(WEB, HOOK_MODULE), "utf8");
const blockSources = Object.fromEntries(
  Object.entries(BLOCK_MODULES).map(([id, rel]) => [id, readFileSync(join(WEB, rel), "utf8")]),
);

export function allowedImports(arm) {
  const imports = {};
  for (const rel of UI_MODULES) {
    const exports = manifestExports.get(rel);
    if (!exports || exports.length === 0) throw new Error(`manifest has no exports for ${rel}`);
    imports[alias(rel)] = exports;
  }
  imports[alias(HOOK_MODULE)] = ["useProductCatalogue"];
  Object.assign(imports, EXTRA_IMPORTS);
  if (arm === "d1c-b" || arm === "d1b-b" || arm === "d1d-b" || arm === "d1e-b") {
    imports[alias(BLOCK_MODULES["block.product-catalogue"])] = ["ProductCatalogue"];
    imports[alias(BLOCK_MODULES["block.magnetic-button"])] = ["MagneticButton"];
  }
  return imports;
}

export function advertisedSymbols(arm) {
  return Object.values(allowedImports(arm)).flat();
}

export function prelude(arm) {
  const lines = [];
  for (const [module, names] of Object.entries(allowedImports(arm))) {
    lines.push(`import { ${names.join(", ")} } from "${module}";`);
  }
  return `${lines.join("\n")}

export default function Generated() {
  const catalogue = useProductCatalogue();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
`;
}

export function tail() {
  return `    </main>
  );
}
`;
}

export function assemble(arm, body) {
  return `${prelude(arm)}${body}\n${tail()}`;
}

function cardNames() {
  return manifestExports.get("src/components/ui/card.tsx");
}

export function contract(arm, request) {
  const lines = [
    request,
    "",
    "The controller already owns the page shell: the file has the imports and an",
    "`export default function Generated()` that returns",
    '`<main className="mx-auto w-full max-w-6xl px-4 py-10"> ... </main>`,',
    "and `const catalogue = useProductCatalogue();` is already declared.",
    "",
    "Return ONLY the JSX children that belong inside the existing main element.",
    "Do not output a main element, placeholder tags, imports, exports, Markdown fences or explanatory text.",
    "",
    "Bindings:",
    '- catalogue: { items: Product[]; status: "loading" | "ready" | "error"; error: string | null; reload: () => void }',
    "- Product: { id: number; name: string; description: string; category: string; price: number; currency: string; imageUrl: string | null }",
    "- toast(message: string): void",
    "",
    "Exact component prop contracts - use ONLY these props; anything not listed is unsupported:",
    `- ${cardNames().join(", ")} (divs: only HTML div attributes; no count; no custom props)`,
    '- Button variant="default"|"destructive"|"outline"|"secondary"|"ghost"|"link" size="default"|"sm"|"lg"|"icon" onClick disabled type (no color; no variant="contained")',
    '- Badge variant="default"|"secondary"|"destructive"|"outline"',
    '- Input (an <input>; standard input attributes; no variant)',
    '- Skeleton (a div; only className; no count; no variant)',
    '- Alert variant="default"|"destructive"; AlertTitle; AlertDescription (no severity)',
    '- Link to="/path" className',
  ];
  if (arm === "d1c-b" || arm === "d1b-b") {
    lines.push(
      "- ProductCatalogue props exactly: items, status, error, onAdd, onSelect, onRetry, emptyLabel",
      "- MagneticButton props: children, onClick, disabled, className, strength, maxDistance",
    );
  }
  lines.push("", "Return the JSX children only.");
  return lines.join("\n");
}

function parseImportedNames(source) {
  const names = new Set();
  for (const match of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*["'][^"']+["']/g)) {
    for (const part of match[1].split(",")) {
      const name = part.trim().split(/\s+as\s+/)[0];
      if (/^[A-Za-z0-9_]+$/.test(name)) names.add(name);
    }
  }
  return names;
}

// Deterministic guard: fail BEFORE inference if any advertised symbol is not imported exactly once.
export function preflight(assembled, advertised) {
  const imported = parseImportedNames(assembled);
  const missing = advertised.filter((name) => !imported.has(name));
  if (missing.length) throw new Error(`preflight: advertised symbols not imported: ${missing.join(", ")}`);
  const counts = new Map();
  for (const match of assembled.matchAll(/import\s*\{([^}]*)\}\s*from/g)) {
    for (const part of match[1].split(",")) {
      const name = part.trim().split(/\s+as\s+/)[0];
      if (/^[A-Za-z0-9_]+$/.test(name)) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  const dupes = [...counts].filter(([, n]) => n > 1).map(([name]) => name);
  if (dupes.length) throw new Error(`preflight: symbols imported more than once: ${dupes.join(", ")}`);
  return { imported: imported.size, advertised: advertised.length };
}

// ---- Structured page composition (Gate D.1d): two generic required slots ----
export function assembleSlots(arm, { hero, catalogue }) {
  return `${prelude(arm)}      <section data-slot="hero" aria-label="Hero">
${hero}
      </section>
      <section data-slot="catalogue" aria-label="Catalogue">
${catalogue}
      </section>
${tail()}`;
}

export function contractSlots(arm, request) {
  if (arm === "d1e-a" || arm === "d1e-b") return contractSlotsD1e(arm, request);
  const lines = [
    request,
    "",
    'The controller owns the page shell: the file has the imports, `export default function Generated()`, and a',
    '<main> containing two sections: `<section data-slot="hero">` and `<section data-slot="catalogue">`.',
    "`const catalogue = useProductCatalogue();` is already declared.",
    "",
    "Return exactly TWO fenced tsx blocks, in this order, each preceded by its label:",
    "HERO: then a ```tsx block with the children for the existing hero section - an <h1> heading, a short paragraph, and a call-to-action.",
    "CATALOGUE: then a ```tsx block with the children for the existing catalogue section - render catalogue.items with loading, error and empty handling.",
    "Do not output <main> or <section> elements, placeholder tags, imports, exports, or any text outside the two blocks.",
    "",
    "Bindings: catalogue {items,status,error,reload}; Product {id,name,description,category,price,currency,imageUrl}; toast(message)",
    "",
    "Exact component prop contracts - use ONLY these props:",
    "- Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle (divs; no count)",
    "- Button variant default|destructive|outline|secondary|ghost|link size default|sm|lg|icon (no color; no contained)",
    "- Badge variant default|secondary|destructive|outline",
    "- Input (an <input>; no variant)",
    "- Skeleton (a div; className only; no count)",
    "- Alert variant default|destructive; AlertTitle; AlertDescription (no severity)",
    "- Link to className",
  ];
  if (arm === "d1d-b") {
    lines.push(
      "",
      "Recommended implementations (optional, preferred):",
      '- Catalogue slot: <ProductCatalogue items={catalogue.items} status={catalogue.status} error={catalogue.error} onAdd={(product) => ...} onSelect={(product) => ...} onRetry={catalogue.reload} emptyLabel="..." /> (props exactly: items, status, error, onAdd, onSelect, onRetry, emptyLabel)',
      "- Hero call-to-action: <MagneticButton onClick={...}>...</MagneticButton> (props: children, onClick, disabled, className, strength, maxDistance; animates toward the pointer and respects prefers-reduced-motion)",
    );
  }
  lines.push("", "Return the two labelled blocks only.");
  return lines.join("\n");
}

// Gate D.1e: exact TypeScript contracts (Fix 1) and fence-tolerant slot parsing (Fix 2).
function contractSlotsD1e(arm, request) {
  const lines = [
    request,
    "",
    "The controller owns the shell: the file has the imports, `export default function Generated()`, and a",
    '<main> containing `<section data-slot="hero">` and `<section data-slot="catalogue">`.',
    "`const catalogue = useProductCatalogue();` is already declared.",
    "",
    "Return exactly TWO labelled blocks, in this order: HERO: then the hero children (an <h1>, a short paragraph, and a call-to-action); CATALOGUE: then the catalogue children (render catalogue.items with loading/error/empty handling). Do not output <main>/<section>, placeholder tags, imports, exports, or any text outside the blocks.",
    "",
    "Bindings (exact TypeScript types):",
    '- catalogue: { items: Product[]; status: "loading" | "ready" | "error"; error: string | null; reload: () => void }',
    '  Loaded state is `catalogue.status === "ready"` (NOT "success"). `catalogue.error` is a string or null - render it directly; do not read `.message`.',
    "- Product: { id: number | string; name: string; description?: string; category?: string; price: number; currency?: string; imageUrl?: string | null }",
    "  imageUrl may be null; guard before using it as an <img src>. toast(message: string): void.",
    "",
    "Exact component prop types (use ONLY these):",
    "- Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter (divs; HTML div attributes; no count)",
    '- Button: variant "default"|"destructive"|"outline"|"secondary"|"ghost"|"link"; size "default"|"sm"|"lg"|"icon"; onClick; disabled; type (no color; no "contained"; no "primary")',
    '- Badge: variant "default"|"secondary"|"destructive"|"outline"',
    "- Input (an <input>; standard input attributes; no variant)",
    "- Skeleton (a div; className only; no count/variant)",
    '- Alert: variant "default"|"destructive"; AlertTitle; AlertDescription (no severity)',
    "- Link: to; className",
  ];
  if (arm === "d1e-b") {
    lines.push(
      "",
      "Recommended implementations (optional, preferred):",
      "- Catalogue slot: <ProductCatalogue items={catalogue.items} status={catalogue.status} error={catalogue.error} onAdd={(product: Product) => void} onSelect={(product: Product) => void} onRetry={() => void} emptyLabel=\"...\" />",
      "  Exact prop types: items: Product[]; status: \"loading\" | \"ready\" | \"error\"; error?: string | null; onAdd?: (product: Product) => void; onSelect?: (product: Product) => void; onRetry?: () => void; emptyLabel?: string.",
      "- Hero call-to-action: <MagneticButton onClick={() => void}>...</MagneticButton>",
      "  Exact prop types: children: React.ReactNode; onClick?: () => void; disabled?: boolean; className?: string; strength?: number; maxDistance?: number. strength and maxDistance are NUMBERS (e.g. strength={0.8} maxDistance={100}), never strings.",
    );
  }
  lines.push("", "Return the two labelled blocks only.");
  return lines.join("\n");
}

// Fence-tolerant: a labelled block is parsed whether or not it has opening/closing fences.
export function extractSlots(text) {
  const heroIdx = text.search(/HERO\s*:/i);
  const catIdx = text.search(/CATALOGUE\s*:/i);
  const clean = (raw) => raw.replace(/^[^:]*:\s*/i, "").replace(/```[a-zA-Z]*/g, "").trim();
  if (heroIdx >= 0 && catIdx > heroIdx) {
    return { hero: clean(text.slice(heroIdx, catIdx)), catalogue: clean(text.slice(catIdx)) };
  }
  const fences = [...text.matchAll(/```(?:tsx|ts|jsx)?\s*\n?([\s\S]*?)```/g)].map((m) => m[1].trim());
  if (fences.length >= 2) return { hero: fences[0], catalogue: fences[1] };
  return { hero: null, catalogue: null };
}

// For tests: expose the raw export lists.
export const registry = {
  ui: Object.fromEntries(UI_MODULES.map((rel) => [rel, manifestExports.get(rel)])),
  hooks: valueExports(hooksSource),
  blocks: Object.fromEntries(Object.entries(blockSources).map(([id, src]) => [id, valueExports(src)])),
};
