// M1 milestone scaffold. The controller owns the page shell, every import and the typed data hook;
// the model returns ONLY the JSX children of the controller-owned root <div>. Import lists and the
// advertised symbols come from ONE source (the real files), and preflight fails before inference if
// an advertised symbol is not imported exactly once.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const API = join(here, "..");
const ROOT = join(API, "..", "..");
const WEB = join(ROOT, "foundation", "web");

export const WRAPPER_PATH = "src/components/generated/RestaurantGenerated.tsx";

const RUNTIME_MODULES = [
  { module: "react-router-dom", file: null, names: ["Link"] },
  { module: "sonner", file: null, names: ["toast"] },
  { module: "@/lib/restaurant", file: "src/lib/restaurant.ts", names: ["useRestaurantSite", "RestaurantSite", "SiteLink"] },
  {
    module: "@/components/blocks/sushi-conveyor/sushi-conveyor-menu",
    file: "src/components/blocks/sushi-conveyor/sushi-conveyor-menu.tsx",
    names: ["SushiConveyorMenu", "ConveyorDish"],
  },
  {
    module: "@/components/blocks/product-detail/product-detail",
    file: "src/components/blocks/product-detail/product-detail.tsx",
    names: ["ProductDetail", "DetailItem"],
  },
  { module: "@/components/blocks/magnetic-button", file: "src/components/blocks/magnetic-button.tsx", names: ["MagneticButton"] },
  { module: "@/components/ui/card", file: "src/components/ui/card.tsx", names: ["Card", "CardHeader", "CardTitle", "CardDescription", "CardContent", "CardFooter"] },
  { module: "@/components/ui/button", file: "src/components/ui/button.tsx", names: ["Button"] },
  { module: "@/components/ui/badge", file: "src/components/ui/badge.tsx", names: ["Badge"] },
  { module: "@/components/ui/separator", file: "src/components/ui/separator.tsx", names: ["Separator"] },
  { module: "@/components/ui/skeleton", file: "src/components/ui/skeleton.tsx", names: ["Skeleton"] },
  { module: "@/components/ui/alert", file: "src/components/ui/alert.tsx", names: ["Alert", "AlertTitle", "AlertDescription"] },
];

function exportsOf(source) {
  const names = new Set();
  for (const m of source.matchAll(/export\s+(?:async\s+)?(?:function|const|class)\s+([A-Za-z0-9_]+)/g)) names.add(m[1]);
  for (const m of source.matchAll(/export\s+(?:type|interface)\s+([A-Za-z0-9_]+)/g)) names.add(m[1]);
  for (const m of source.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(",")) {
      const name = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop();
      if (/^[A-Za-z0-9_]+$/.test(name)) names.add(name);
    }
  }
  return names;
}

// Validate every advertised local symbol against the file that declares it.
for (const entry of RUNTIME_MODULES) {
  if (!entry.file) continue;
  const declared = exportsOf(readFileSync(join(WEB, entry.file), "utf8"));
  const missing = entry.names.filter((name) => !declared.has(name));
  if (missing.length) throw new Error(`scaffold-m1: ${entry.file} does not export ${missing.join(", ")}`);
}

export function allowedImports() {
  return Object.fromEntries(RUNTIME_MODULES.map((e) => [e.module, e.names]));
}

export function advertisedSymbols() {
  return RUNTIME_MODULES.flatMap((e) => e.names);
}

export function prelude() {
  const lines = RUNTIME_MODULES.map((e) => `import { ${e.names.join(", ")} } from "${e.module}";`);
  return `${lines.join("\n")}

export default function Generated() {
  const site = useRestaurantSite();
  return (
    <div className="min-h-svh bg-background text-foreground antialiased">
`;
}

export function tail() {
  return `    </div>
  );
}
`;
}

export function assemble(body) {
  return `${prelude()}${body}\n${tail()}`;
}

export function contract(request) {
  return [
    request,
    "",
    "You are composing a COMPLETE restaurant website. The controller already owns the shell: this",
    "file has all the imports, `export default function Generated()`, and `const site = useRestaurantSite();`",
    "and returns `<div className=\"min-h-svh bg-background text-foreground antialiased\"> ... </div>`.",
    "",
    "Return ONLY the JSX children that belong inside that existing <div>. Do not output <main>, a root",
    "wrapper <div>, imports, exports, Markdown fences, comments about the code, or any prose.",
    "Use only the components and bindings listed below. Use Tailwind utility classes for all styling.",
    "",
    "You MUST compose, in this order:",
    "1. A responsive navigation bar: the restaurant name/identity, and the site.links as in-page",
    "   <a> anchors; include a mobile menu button (useState) that toggles the links on small screens.",
    "2. A hero: a large <h1> headline, a supporting paragraph, and the REQUIRED animated CTA",
    "   <MagneticButton onClick={site.goToMenu}>Explore the menu</MagneticButton>.",
    "3. A menu <section id=\"menu\"> that binds the REQUIRED components: render",
    "   <SushiConveyorMenu items={site.dishes} onAdd={(dish) => site.inspect(dish)} eyebrow=... heading=... caption=... autoplay />",
    "   and, when a dish is open, <ProductDetail item={site.detail} onDismiss={site.closeDetail} action={site.detailAction} />.",
    "4. A supporting section <section id=\"story\"> with a heading and short copy (a few Cards or text).",
    "5. A footer <footer id=\"visit\"> with the restaurant name and the site.links, plus a small note.",
    "",
    "Exact TypeScript bindings (use ONLY these; anything else is unsupported):",
    '- site: { status: "loading" | "ready" | "error"; error: string | null; reload: () => void;',
    "    dishes: ConveyorDish[]; detail: DetailItem | null;",
    "    inspect: (dish: ConveyorDish) => void; closeDetail: () => void;",
    "    detailAction: { label: string; onActivate: (item: DetailItem) => void };",
    "    ordered: number; goToMenu: () => void; links: SiteLink[] }",
    "- SiteLink: { label: string; href: string }",
    '- ConveyorDish: { id: string; name: string; description?: string; price: string; tier?: 1|2|3|4|5; image: string; details?: string[] }',
    "- DetailItem: { id: string | number; title: string; description?: string; category?: string; image?: string; priceLabel: string }",
    "",
    "States you MUST handle in the menu section: while site.status === \"loading\" show <Skeleton />"
      + " placeholders; if site.status === \"error\" show <Alert variant=\"destructive\"> with site.error and a"
      + " <Button onClick={site.reload}>Retry</Button>; if site.dishes.length === 0 (and ready) show an"
      + " empty message such as <p>Our menu is being prepared.</p>.",
    "",
    "Exact component prop types (use ONLY these):",
    '- SushiConveyorMenu: items: ConveyorDish[]; eyebrow?: string; heading?: string; caption?: string; action?: React.ReactNode; autoplay?: boolean; onAdd?: (dish: ConveyorDish) => void; className?: string',
    "- ProductDetail: item: DetailItem | null; onDismiss: () => void; action?: { label: string; onActivate: (item: DetailItem) => void }",
    "- MagneticButton: children: React.ReactNode; onClick?: () => void; disabled?: boolean; className?: string",
    "- Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter (divs; HTML div attributes only)",
    '- Button: variant "default"|"destructive"|"outline"|"secondary"|"ghost"|"link"; size "default"|"sm"|"lg"|"icon"; onClick; disabled; type',
    '- Badge: variant "default"|"secondary"|"destructive"|"outline"',
    "- Separator: className, orientation",
    "- Skeleton: className only",
    '- Alert: variant "default"|"destructive"; AlertTitle; AlertDescription',
    "- Link: to: string; className",
    "",
    "Return the JSX children only.",
  ].join("\n");
}

// M1b: the two controller-surface fixes for the M1 failure modes. The model returned JSX children
// only, so it could not declare local state, and it invented a `site.name` binding. Both are the
// controller's remit: provide the identity and the compact-nav state as typed members. Nothing else
// about the request, model or options changes.
export function contractV2(request) {
  const base = contract(request);
  const swaps = [
    [
      '- site: { status: "loading" | "ready" | "error"; error: string | null; reload: () => void;',
      '- site: { name: string; status: "loading" | "ready" | "error"; error: string | null; reload: () => void;',
    ],
    [
      "    ordered: number; goToMenu: () => void; links: SiteLink[] }",
      "    ordered: number; goToMenu: () => void; links: SiteLink[]; menuOpen: boolean; toggleMenu: () => void }",
    ],
    [
      "   <a> anchors; include a mobile menu button (useState) that toggles the links on small screens.",
      "   <a> anchors; include a mobile menu button wired to site.menuOpen and site.toggleMenu (the\n   controller owns that state - do not declare your own state or read any other site.* field).",
    ],
    [
      "1. A responsive navigation bar: the restaurant name/identity, and the site.links as in-page",
      "1. A responsive navigation bar: use site.name as the restaurant identity text, and the site.links as in-page",
    ],
    [
      "5. A footer <footer id=\"visit\"> with the restaurant name and the site.links, plus a small note.",
      "5. A footer <footer id=\"visit\"> with site.name and the site.links, plus a small note.",
    ],
  ];
  let text = base;
  for (const [from, to] of swaps) {
    if (!text.includes(from)) throw new Error(`contractV2: anchor not found: ${from.slice(0, 50)}`);
    text = text.replace(from, to);
  }
  return text;
}

// ---------------------------------------------------------------------------
// M1c: structural binding. The controller mounts the three required components
// itself (ctaElement / menuElement / detailElement), including the loading,
// error and empty branches, and the model authors the five page sections around
// them. The required binding is then guaranteed by construction rather than by
// prose, which the M1/M1b runs showed the model does not reliably follow.
// ---------------------------------------------------------------------------
export const M1C_SLOTS = ["NAV", "HERO", "MENU", "STORY", "FOOTER"];

// M2 Fix 3: the controller's CTA is restyled (through the block's tailwind-merge `cn`) to an
// inverse pill that contrasts with a `bg-primary` hero band in both light and dark themes.
const CTA_M2 = `<MagneticButton className="bg-background text-foreground ring-1 ring-border shadow-xl" onClick={site.goToMenu}>Explore the menu</MagneticButton>`;
const CTA_M1 = `<MagneticButton onClick={site.goToMenu}>Explore the menu</MagneticButton>`;

export function preludeSlots(arm = "m1") {
  const lines = RUNTIME_MODULES.map((e) => `import { ${e.names.join(", ")} } from "${e.module}";`);
  const cta = arm === "m2b" ? CTA_M2 : CTA_M1;
  return `${lines.join("\n")}

export default function Generated() {
  const site = useRestaurantSite();
  const ctaElement = ${cta};
  const menuElement = (
    <div className="mx-auto w-full max-w-6xl">
      {site.status === "loading" && <Skeleton className="h-64 w-full" />}
      {site.status === "error" && (
        <Alert variant="destructive">
          <AlertTitle>We could not load the menu</AlertTitle>
          <AlertDescription>{site.error}</AlertDescription>
          <Button className="mt-3" onClick={site.reload}>Retry</Button>
        </Alert>
      )}
      {site.status === "ready" && site.dishes.length === 0 && <p className="py-10 text-center text-muted-foreground">Our menu is being prepared.</p>}
      {site.status === "ready" && site.dishes.length > 0 && (
        <SushiConveyorMenu items={site.dishes} onAdd={site.inspect} autoplay />
      )}
    </div>
  );
  const detailElement = <ProductDetail item={site.detail} onDismiss={site.closeDetail} action={site.detailAction} />;
  return (
    <div className="min-h-svh bg-background text-foreground antialiased">
`;
}

export function assembleSlots(slots, arm = "m1") {
  const [nav, hero, menu, story, footer] = M1C_SLOTS.map((n) => slots[n] ?? "");
  return `${preludeSlots(arm)}      <header data-slot="nav">
${nav}
      </header>
      <section data-slot="hero">
${hero}
      </section>
      <section id="menu" data-slot="menu">
${menu}
      </section>
      <section id="story" data-slot="story">
${story}
      </section>
      <footer id="visit" data-slot="footer">
${footer}
      </footer>
      {detailElement}
${tail()}`;
}

export function contractM1c(request) {
  return [
    request,
    "",
    "You are composing a COMPLETE restaurant website. The controller owns the shell: the file already",
    "has all imports and declares `site = useRestaurantSite()` plus three pre-built elements you must",
    "place: `ctaElement` (the animated hero CTA), `menuElement` (the live menu with all states) and",
    "`detailElement` (the dish panel). The shell provides five empty sections with these labels:",
    "NAV, HERO, MENU, STORY, FOOTER.",
    "",
    "Return exactly FIVE labelled blocks, in this order, each introduced by its label and a colon:",
    "NAV: the contents of the top navigation <header>.",
    "HERO: the contents of the hero <section> (a large <h1> headline, a supporting <p>, and {ctaElement}).",
    "MENU: the contents of the menu <section> (a heading/intro, then {menuElement}).",
    "STORY: the contents of the supporting <section> (a heading and a few cards or short copy).",
    "FOOTER: the contents of the <footer> (the restaurant identity via site.name, the site.links, and a small note).",
    "",
    "Each block is JSX CHILDREN for an existing element. Do NOT output the <header>/<section>/<footer>",
    "tags themselves, do NOT output <main>, imports, exports, Markdown fences, or any prose outside the",
    "blocks. The HERO block MUST contain {ctaElement}; the MENU block MUST contain {menuElement}.",
    "There is no need to render the dish panel yourself: the shell already renders {detailElement}.",
    "",
    "Exact bindings (use ONLY these):",
    '- site: { name: string; status: "loading" | "ready" | "error"; error: string | null; reload: () => void;',
    "    dishes: ConveyorDish[]; detail: DetailItem | null; inspect: (dish: ConveyorDish) => void;",
    "    closeDetail: () => void; detailAction: { label: string; onActivate: (item: DetailItem) => void };",
    "    ordered: number; goToMenu: () => void; links: SiteLink[]; menuOpen: boolean; toggleMenu: () => void }",
    "- SiteLink: { label: string; href: string }",
    "- ctaElement / menuElement / detailElement: React.ReactNode (already built - just place them)",
    "",
    "Exact component prop types (use ONLY these):",
    "- Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter (divs; HTML div attributes only)",
    '- Button: variant "default"|"destructive"|"outline"|"secondary"|"ghost"|"link"; size "default"|"sm"|"lg"|"icon"; onClick; disabled; type',
    '- Badge: variant "default"|"secondary"|"destructive"|"outline"',
    "- Separator: className, orientation",
    "- Skeleton: className only",
    '- Alert: variant "default"|"destructive"; AlertTitle; AlertDescription',
    "- Link: to: string; className",
    "",
    "Design notes: use Tailwind utility classes; keep one coherent palette and generous spacing; make",
    "the hero visually dominant; ensure the nav collapses on small screens using site.menuOpen and",
    "site.toggleMenu. Return the five labelled blocks only.",
  ].join("\n");
}

// M1e: required design rules. M1d produced a functionally complete page that was visually unusable
// (white-on-white hero because the model wrote `bg-cover h-screen text-white` with no image, a nav
// toggle that revealed nothing, footer links concatenated inside one <p>, and raw palette classes
// instead of theme tokens). These rules are enforceable statically and in the browser.
export function contractM1e(request) {
  return `${contractM1c(request)}

DESIGN RULES (REQUIRED - a violation fails the attempt):
1. Use ONLY the theme tokens for colour: bg-background, text-foreground, text-muted-foreground,
   bg-card, text-card-foreground, border-border, bg-primary, text-primary-foreground,
   bg-secondary, bg-accent, bg-muted. NEVER use raw palette classes (bg-white, text-white,
   bg-black, text-black, bg-gray-*, text-gray-*, bg-slate-*, text-slate-*, bg-zinc-*, bg-neutral-*).
2. Do NOT use h-screen, bg-cover, bg-center or any background-image utility. The hero must be a
   token background with readable contrast: either <section className="bg-background text-foreground">
   or a coloured band <div className="bg-primary text-primary-foreground">.
3. The hero <h1> must use text-4xl or larger and its text must contrast with its own background.
4. The mobile navigation must actually reveal the links: render
   {site.menuOpen && (<div className="md:hidden ...">{site.links.map(link => <Link .../>)}</div>)}
   so the toggle is not a dead control at small widths.
5. The footer must render each link as its own element inside a flex row with gap (e.g.
   <ul className="flex gap-4">), never several links concatenated inside a single <p>.
6. Body text must be at least text-sm; headings text-2xl or larger.`;
}

// M1f: legibility rule. M1e fixed the palette/footer/mobile-nav but put the NAV brand in an <h1>
// with text-primary-foreground on a light nav background -> the restaurant name was invisible
// (contrast 1.03) and the page had two <h1>s.
export function contractM1f(request) {
  return `${contractM1e(request)}
7. Text legibility: every piece of text must be legible on the surface it sits on. Use
   text-foreground or text-muted-foreground on bg-background/bg-card/bg-muted, and use
   text-primary-foreground ONLY inside an element that also sets bg-primary. Never put
   text-primary-foreground on a light background.
8. The restaurant brand in the navigation must be a <span> or <div> with text-foreground (not an
   <h1>). There must be exactly ONE <h1> on the page, and it belongs to the hero.`;
}

export function designViolationsF(slots) {
  const problems = [...designViolations(slots)];
  for (const label of M1C_SLOTS) {
    const body = slots[label] ?? "";
    if (body.includes("text-primary-foreground") && !body.includes("bg-primary")) {
      problems.push(`${label} uses text-primary-foreground without a bg-primary surface (illegible)`);
    }
  }
  if (/<\s*h1[\s>]/i.test(slots.NAV ?? "")) problems.push("NAV uses an <h1>; the brand must be a <span>/<div> and the only <h1> belongs to the hero");
  return problems;
}

// M2-B: the same contract plus the four approved visual-contract fixes (container, desktop+mobile
// navigation, contrasting CTA on a hero band, curated local imagery). Written out explicitly so the
// arm's contract is self-contained and frozen.
export function contractM2(request) {
  return [
    request,
    "",
    "You are composing a COMPLETE, polished restaurant website. The controller owns the shell: the",
    "file already has all imports and declares `site = useRestaurantSite()` plus three pre-built",
    "elements you must place: `ctaElement` (the animated hero call-to-action), `menuElement` (the live",
    "menu with all states) and `detailElement` (the dish panel). The shell provides five empty",
    "sections labelled NAV, HERO, MENU, STORY, FOOTER.",
    "",
    "Return exactly FIVE labelled blocks, in this order, each introduced by its label and a colon:",
    "NAV: contents of the top navigation <header>.",
    "HERO: contents of the hero <section> (a large <h1>, a supporting <p>, and {ctaElement}).",
    "MENU: contents of the menu <section> (a heading/intro, then {menuElement}).",
    "STORY: contents of the supporting <section> (a heading and a few cards).",
    "FOOTER: contents of the <footer> (site.name, site.links, a small note).",
    "",
    "Each block is JSX CHILDREN for an existing element: do NOT output the <header>/<section>/<footer>",
    "tags, <main>, imports, exports, fences, or prose outside the blocks. HERO must contain",
    "{ctaElement}; MENU must contain {menuElement}. The shell already renders {detailElement}.",
    "",
    "VISUAL REQUIREMENTS (REQUIRED - a violation fails the attempt):",
    "1. Layout container: wrap the content of EVERY section in `<div className=\"container-shell\">`",
    "   (a centred, padded container provided by the foundation). Never leave section content flush.",
    "2. Navigation: render BOTH (a) a desktop row of links visible from md up, e.g.",
    "   `<div className=\"hidden md:flex items-center gap-6\">{site.links.map(l => <Link key={l.href} to={l.href} .../>)}</div>`",
    "   AND (b) a mobile control `<button className=\"md:hidden\" onClick={site.toggleMenu}>` plus",
    "   `{site.menuOpen && (<div className=\"md:hidden ...\">...links...</div>)}`. Links must be real",
    "   <Link to={link.href}> anchors.",
    "3. Hero: the hero band must be `<div className=\"relative bg-primary text-primary-foreground\">`",
    "   so the controller's inverse CTA contrasts with it. Keep the headline and copy legible.",
    "4. Imagery: you MAY use the curated local assets at /media/hero-dining.svg and",
    "   /media/texture-linen.svg. If you use a hero image, do it as an <img className=\"absolute inset-0",
    "   h-full w-full object-cover\" src=\"/media/hero-dining.svg\" alt=\"\"/> inside the relative hero",
    "   container, with an overlay <div className=\"absolute inset-0 bg-primary/70\"/> under the text.",
    "   NEVER invent external URLs: only /media/* paths are permitted.",
    "5. Colour: use ONLY theme tokens (bg-background, text-foreground, text-muted-foreground, bg-card,",
    "   border-border, bg-primary, text-primary-foreground, bg-secondary, bg-muted, bg-accent).",
    "   No raw palette classes (bg-white, text-gray-600, ...). No h-screen. Exactly ONE <h1> (the hero);",
    "   the nav brand is a <span> or <div> with text-foreground.",
    "6. Typography: hero <h1> text-4xl or larger; section headings text-2xl or larger; body text at",
    "   least text-sm. Use generous vertical spacing between sections (py-16 or more).",
    "",
    "Exact bindings (use ONLY these):",
    '- site: { name: string; status: "loading" | "ready" | "error"; error: string | null; reload: () => void;',
    "    dishes: ConveyorDish[]; detail: DetailItem | null; inspect: (dish: ConveyorDish) => void;",
    "    closeDetail: () => void; detailAction: { label: string; onActivate: (item: DetailItem) => void };",
    "    ordered: number; goToMenu: () => void; links: SiteLink[]; menuOpen: boolean; toggleMenu: () => void }",
    "- SiteLink: { label: string; href: string }",
    "- ctaElement / menuElement / detailElement: React.ReactNode (already built - just place them)",
    "",
    "Exact component prop types (use ONLY these):",
    "- Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter (divs; HTML div attributes only)",
    '- Button: variant "default"|"destructive"|"outline"|"secondary"|"ghost"|"link"; size "default"|"sm"|"lg"|"icon"; onClick; disabled; type',
    '- Badge: variant "default"|"secondary"|"destructive"|"outline"',
    "- Separator: className, orientation",
    "- Skeleton: className only",
    '- Alert: variant "default"|"destructive"; AlertTitle; AlertDescription',
    "- Link: to: string; className",
    "",
    "Use Tailwind utility classes for everything else. Keep one coherent palette, a clear hierarchy and",
    "a professional finish on desktop and mobile. Return the five labelled blocks only.",
  ].join("\n");
}

const MEDIA_ALLOWED = /\/media\/[a-z0-9-]+\.(svg|png|jpe?g|webp)/gi;

/** M2 static checks: the four fixes, made enforceable before compiling. */
export function designViolationsM2(slots, webRoot) {
  const problems = designViolationsF(slots);
  const all = M1C_SLOTS.map((s) => slots[s] ?? "").join("\n");

  // Fix 1: the centred, padded container must be used in the sections.
  const shellCount = M1C_SLOTS.filter((s) => (slots[s] ?? "").includes("container-shell")).length;
  if (shellCount < 4) problems.push(`only ${shellCount}/5 sections use the container-shell layout container`);

  // Fix 2: a desktop link row AND a separate mobile panel.
  const nav = slots.NAV ?? "";
  if (!/\bmd:(flex|grid|block)\b/.test(nav)) problems.push("NAV has no desktop link row (md:flex/grid/block)");
  if (!nav.includes("menuOpen")) problems.push("NAV has no mobile panel driven by site.menuOpen");

  // Fix 3: the hero must be a bg-primary band so the inverse CTA contrasts with it.
  if (!(slots.HERO ?? "").includes("bg-primary")) problems.push("HERO is not a bg-primary band (inverse CTA would not contrast)");

  // Fix 4: imagery must be local and must exist.
  for (const match of all.matchAll(/https?:\/\/[^\s"')]+/g)) problems.push(`external URL in markup: ${match[0].slice(0, 40)}`);
  if (webRoot) {
    for (const match of all.matchAll(MEDIA_ALLOWED)) {
      const asset = match[0];
      if (!existsSync(join(webRoot, "public", asset.replace(/^\//, "")))) problems.push(`referenced media does not exist: ${asset}`);
    }
  }
  if (/<img\b(?![^>]*\balt=)/.test(all)) problems.push("an <img> is missing an alt attribute");
  return problems;
}

/** Deterministic static design checks (run before compiling; failures feed the repair prompt). */
export function designViolations(slots) {
  const problems = [];
  const raw = /(^|\s)(bg|text|border|from|to)-(white|black|gray|slate|zinc|neutral|stone)(-\d{2,3})?(\s|"|$)/;
  const banned = [/h-screen/, /bg-cover/, /bg-center/];
  for (const label of M1C_SLOTS) {
    const body = slots[label] ?? "";
    if (raw.test(body)) problems.push(`${label} uses raw palette classes (use theme tokens)`);
    for (const re of banned) {
      if (re.test(body)) problems.push(`${label} uses ${re.source.replace(/\\/g, "")} (no background-image utilities or h-screen)`);
    }
  }
  if (!(slots.NAV ?? "").includes("menuOpen")) problems.push("NAV does not render a mobile panel from site.menuOpen (dead toggle)");
  return problems;
}

/** Fence-tolerant parse of the five labelled M1c blocks. */
export function extractSlotsM1c(text) {
  const cleaned = text.replace(/```[a-zA-Z]*/g, "");
  const out = {};
  const marks = [];
  for (const label of M1C_SLOTS) {
    const re = new RegExp(`(^|\\n)\\s*${label}\\s*:`, "i");
    const m = cleaned.match(re);
    if (m) marks.push({ label, index: m.index + (m[1] === "\n" ? 1 : 0) });
  }
  marks.sort((a, b) => a.index - b.index);
  for (let i = 0; i < marks.length; i += 1) {
    const start = marks[i].index;
    const end = i + 1 < marks.length ? marks[i + 1].index : cleaned.length;
    let chunk = cleaned.slice(start, end);
    chunk = chunk.replace(/^\s*[A-Z]+\s*:/, "");
    out[marks[i].label] = chunk.trim();
  }
  return out;
}

// Each slot is the child content of a specific controller-owned wrapper element; only that exact
// element (plus <main>) is forbidden inside it. A <nav> inside the <header> wrapper, for example, is
// valid HTML and must not be rejected (the M1c run was invalidated by an over-strict version of this).
const WRAPPER_TAG = { NAV: "header", HERO: "section", MENU: "section", STORY: "section", FOOTER: "footer" };

export function structuralViolations(slots) {
  const problems = [];
  for (const label of M1C_SLOTS) {
    const body = slots[label];
    if (!body) { problems.push(`${label} missing`); continue; }
    if (/<\s*main[\s>]/i.test(body)) problems.push(`${label} contains <main>`);
    const tag = WRAPPER_TAG[label];
    if (new RegExp(`<\\s*${tag}[\\s>]`, "i").test(body)) problems.push(`${label} contains its own <${tag}> tag`);
    if (/^\s*import\s/m.test(body) || /export\s+default/.test(body)) problems.push(`${label} contains imports/exports`);
  }
  if (slots.HERO && !slots.HERO.includes("ctaElement")) problems.push("HERO does not place {ctaElement}");
  if (slots.MENU && !slots.MENU.includes("menuElement")) problems.push("MENU does not place {menuElement}");
  return problems;
}

function parseImportedNames(source) {
  const names = new Set();
  for (const m of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*["'][^"']+["']/g)) {
    for (const part of m[1].split(",")) {
      const name = part.trim().split(/\s+as\s+/)[0];
      if (/^[A-Za-z0-9_]+$/.test(name)) names.add(name);
    }
  }
  return names;
}

export function preflight(assembled, advertised = advertisedSymbols()) {
  const imported = parseImportedNames(assembled);
  const missing = advertised.filter((name) => !imported.has(name));
  if (missing.length) throw new Error(`preflight: advertised symbols not imported: ${missing.join(", ")}`);
  const counts = new Map();
  for (const m of assembled.matchAll(/import\s*\{([^}]*)\}\s*from/g)) {
    for (const part of m[1].split(",")) {
      const name = part.trim().split(/\s+as\s+/)[0];
      if (/^[A-Za-z0-9_]+$/.test(name)) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  const dupes = [...counts].filter(([, n]) => n > 1).map(([name]) => name);
  if (dupes.length) throw new Error(`preflight: symbols imported more than once: ${dupes.join(", ")}`);
  return { imported: imported.size, advertised: advertised.length };
}

/** Strip fences/prose from the model output; return the JSX children it produced. */
export function extractBody(text) {
  let body = text.replace(/```[a-zA-Z]*/g, "").trim();
  const first = body.search(/<[A-Za-z]/);
  if (first > 0) body = body.slice(first);
  return body.trim();
}

/** Deterministic contract violations (checked before compiling). */
export function bodyViolation(body) {
  if (!body) return "empty output";
  if (!/<[A-Za-z]/.test(body)) return "no JSX elements";
  if (/<\s*main[\s>]/i.test(body)) return "contains <main>";
  if (/^\s*import\s/m.test(body)) return "contains an import statement";
  if (/export\s+default/.test(body) || /function\s+Generated/.test(body)) return "contains an export or function Generated";
  if (/<\s*QWEN_BODY/i.test(body)) return "contains a placeholder tag";
  return "";
}

export const REQUIRED_BINDINGS = {
  SushiConveyorMenu: /<\s*SushiConveyorMenu[\s>]/,
  ProductDetail: /<\s*ProductDetail[\s>]/,
  MagneticButton: /<\s*MagneticButton[\s>]/,
};

export function missingBindings(body) {
  return Object.entries(REQUIRED_BINDINGS).filter(([, re]) => !re.test(body)).map(([name]) => name);
}
