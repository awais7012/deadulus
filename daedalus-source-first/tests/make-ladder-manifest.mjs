#!/usr/bin/env node
// Generates the COMPONENT MANIFEST for the ladder (R2/R1). It is produced by this script from the repository,
// never by a model. Output: docs/ladder-manifest.json (committed).
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
// The manifest must describe THE PROJECT THE MODEL IS GIVEN, not the source repository. Point
// LADDER_PROJECT_ROOT at a prepared run project; every path below is then checked against it.
const PROJ = process.env.LADDER_PROJECT_ROOT || join(ROOT, "foundation/web");
const fileCandidates = (p) => {
  const base = p.replace(/^@\//, "src/");
  return [base + ".tsx", base + ".ts", base + "/index.tsx", base + "/index.ts"];
};
const resolveInProject = (p) => fileCandidates(p).find((c) => existsSync(join(PROJ, c))) || null;
const sha = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const exportsOf = (src) =>
  [...src.matchAll(/export\s+(?:async\s+)?(?:function|const|interface|type|class)\s+([A-Za-z0-9_]+)/g)].map((m) => m[1]);

const primitivesAll = JSON.parse(read("foundation/web/component-manifest.json")).components
  .filter((c) => ["button", "input", "select", "card", "table", "dialog", "sheet", "badge", "separator", "skeleton"].includes(c.name))
  .map((c) => ({ name: c.name, importPath: `@/components/ui/${c.name}`,
                 exports: c.exports ?? [], usage: "import { X } from \"@/components/ui/" + c.name + "\";",
                 note: "Frozen shadcn primitive; styling only, no app state." }));
// Only primitives the prepared project actually contains are advertised.
const primitives = primitivesAll.filter((c) => resolveInProject(c.importPath));

const cartSrc = read("foundation/web/src/lib/cart-core.ts") + read("foundation/web/src/lib/cart.tsx");
const cartApi = (() => {
  const block = cartSrc.match(/export interface CartApi \{([\s\S]*?)\}/)?.[1] ?? "";
  return block.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//") && l !== "}");
})();

const productCard = {
  name: "ProductCard",
  importPath: "@/components/blocks/product-card",
  exports: exportsOf(read("foundation/web/src/components/blocks/product-card.tsx")),
  props: ["product: { id, name, price }", "imageSrc: string", "sizes?: string[]", "onAdd: () => void",
          "href?: string", "base?: string", "added?: boolean"],
  usage: 'import { ProductCard } from "@/components/blocks/product-card";\n<ProductCard product={p} imageSrc={resolveAsset(p.image)} sizes={p.sizes} href={withBase(`/store/product/${p.id}`, routerBase())} onAdd={() => cart.add({ id: p.id, name: p.name, price: p.price, size: "M" })} />',
};

const hero = {
  name: "SneakerProductHero (the hero)",
  importPath: "@/components/blocks/sneaker-product-hero/sneaker-product-hero",
  adapter: { importPath: "@/components/blocks/sneaker-product-hero/adapter", export: "toSneakerHero",
             note: "Pass category 'apparel' with sizes [{label}] to satisfy the domain gate; no stock figure." },
  exports: ["SneakerProductHero", "availability", "sizeStats"],
  props: JSON.parse(read("registry/releases/block.sneaker-product-hero/1.1.0/manifest.json")).props,
};

const chrome = {
  navbar: { name: "ShopNavbar", importPath: "@/components/blocks/shop-navbar", props: ["brand: string", "basePath?: string"], usage: '<ShopNavbar brand="XYZ" basePath="/store" />' },
  footer: { name: "ShopFooter", importPath: "@/components/blocks/shop-footer", props: ["brand: string"], usage: '<ShopFooter brand="XYZ" />' },
  routerHelpers: { name: "routerBase, withBase", importPath: "@/lib/router-base", props: [], usage: 'import { routerBase, withBase } from "@/lib/router-base";' },
  resolveAsset: { name: "resolveAsset", importPath: "@/lib/asset-url", props: ["src: string | null", "base: string"], usage: 'import { resolveAsset } from "@/lib/asset-url";' },
};

const fixture = {
  importPath: "@/lib/shop/fixture",
  shape: "{ id: string, name: string, category: string, price: number, copy: string, assetId: string, sizes: string[] }",
  exports: exportsOf(read("foundation/web/src/lib/shop/fixture.ts")),
  imageIds: JSON.parse(read("docs/ladder-image-ids.json")),
};

const manifest = {
  generated_by: "tests/make-ladder-manifest.mjs (script, not a model)",
  generated_at_utc: new Date().toISOString(),
  note: "Import exactly as shown. These components already exist; do not re-implement them.",
  primitives, cart: { importPath: "@/lib/cart", exports: ["CartProvider", "useCart"], api: cartApi,
    usage: 'import { useCart } from "@/lib/cart";  const cart = useCart();  cart.add({ id, name, price, size });',
    note: "The hook persists to localStorage; do not write your own cart storage." },
  productCard, hero, chrome, fixture,
};
const allPaths = [
  ...primitives.map((x) => x.importPath),
  cart.importPath, productCard.importPath, hero.importPath, hero.adapter.importPath,
  chrome.navbar.importPath, chrome.footer.importPath, chrome.routerHelpers.importPath, chrome.resolveAsset.importPath,
  fixture.importPath,
];
const unresolved = allPaths.filter((x) => !resolveInProject(x));
if (unresolved.length) {
  console.error("MANIFEST REFUSED — these manifest paths do not exist in " + PROJ + ": " + unresolved.join(", "));
  process.exit(1);
}
manifest.project_root = PROJ;
manifest.validated_against = PROJ;
manifest.paths_validated = allPaths.length;
const text = JSON.stringify(manifest, null, 2) + "\n";
writeFileSync(join(ROOT, "docs/ladder-manifest.json"), text);
console.log(JSON.stringify({ file: "docs/ladder-manifest.json", bytes: text.length, sha256: sha(text),
  primitives: primitives.length, cartMethods: cartApi.length }, null, 1));
