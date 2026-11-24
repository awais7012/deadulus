// Part 3 — slot schema, deterministic filler and byte-identity, with the required broken variants.
// No model, no network. Every "broken variant" test asserts that the guard actually catches the break.
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  applyWrites, fill, hashTemplate, IllegalWriteError, loadLibrary, loadSlotSchema,
  validateContent, verifyIdentity, ContentError,
} from "../scripts/lib/slot-fill.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const SCHEMA = loadSlotSchema(ROOT);
const LIB = loadLibrary(ROOT);

function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), "slot-"));
  for (const entry of Object.values(SCHEMA.templateFiles)) {
    const dest = join(root, entry.path);
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(join(ROOT, entry.path), dest);
  }
  mkdirSync(join(root, dirname(SCHEMA.writableFiles[0])), { recursive: true });
  writeFileSync(join(root, SCHEMA.writableFiles[0]), "// placeholder\n");
  return root;
}
const SNEAKER = {
  domain: "footwear", brand: "Kestrel", eyebrow: "Footwear", heading: "Kestrel Vapor Pace 3",
  intro: "A daily trainer with a calm ride.", note: "Sizes and stock are not shown.",
  story: "Built for easy miles.", storyHeading: "Story",
  details: [{ label: "Category", value: "Footwear" }],
  currency: "$",
  products: [{ name: "Kestrel Vapor Pace 3", price: 250, copy: "Daily trainer", assetId: "footwear-01" }],
};
const SHIRT = {
  domain: "shirts", brand: "XYZ", eyebrow: "Shirts", heading: "Everyday Oxford",
  intro: "A crisp cotton shirt for work and weekends.", note: "Demonstration catalogue; no live stock.",
  story: "Cut from mid-weight cotton.", storyHeading: "Story",
  details: [{ label: "Fabric", value: "Cotton" }],
  currency: "$",
  products: [
    { name: "Everyday Oxford", price: 59, copy: "Mid-weight cotton", assetId: "shirts-01" },
    { name: "Weekend Tee", price: 29, copy: "Heavy jersey", assetId: "shirts-02" },
  ],
};
const withPhoto = (c) => ({ ...c, products: c.products.map((p, i) => i === 0 ? { ...p, assetId: null } : p) });

function runFill(root, content) {
  const before = hashTemplate(root, SCHEMA);
  const filled = fill(root, SCHEMA, content, LIB);
  const applied = applyWrites(root, SCHEMA, filled.writable);
  return { filled, applied, identity: verifyIdentity(root, SCHEMA, before) };
}

test("1. sneaker content fills the template; identity outside slots holds", () => {
  const root = tempRoot();
  try {
    const { filled, applied, identity } = runFill(root, SNEAKER);
    assert.deepEqual(filled.assetPlan.expectedAssetCategory, "footwear");
    assert.equal(filled.assetPlan.degraded, false);
    assert.equal(filled.props.variants[0].src, "/media/library/footwear-01.webp");
    assert.deepEqual(applied, [SCHEMA.writableFiles[0]]);
    assert.deepEqual(identity.changed, [], "no template file may change");
    assert.equal(identity.ok, true);
    const written = readFileSync(join(root, SCHEMA.writableFiles[0]), "utf8");
    assert.match(written, /Deterministic assembly/);
    assert.match(written, /Kestrel Vapor Pace 3/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("2. shirt content fills the SAME template; identity outside slots holds", () => {
  const root = tempRoot();
  try {
    const { filled, identity } = runFill(root, SHIRT);
    assert.equal(filled.assetPlan.expectedAssetCategory, "shirts");
    assert.deepEqual(filled.props.variants.map((v) => v.src),
      ["/media/library/shirts-01.webp", "/media/library/shirts-02.webp"]);
    assert.deepEqual(identity.changed, []);
    assert.equal(identity.ok, true);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("3. both contents keep every non-slot template file byte-identical", () => {
  for (const content of [SNEAKER, SHIRT]) {
    const root = tempRoot();
    try {
      const before = hashTemplate(root, SCHEMA);
      fill(root, SCHEMA, content, LIB);
      const identity = verifyIdentity(root, SCHEMA, before);
      assert.deepEqual(identity.changed, []);
      assert.equal(identity.checked, 4, "component, adapter, page and stylesheet are hashed");
    } finally { rmSync(root, { recursive: true, force: true }); }
  }
});

test("4. an illegal write outside a slot is rejected (broken variant caught)", () => {
  const root = tempRoot();
  try {
    const filled = fill(root, SCHEMA, SNEAKER, LIB);
    // BROKEN VARIANT: a filler that also returns a write to the mounted page.
    const pagePath = SCHEMA.templateFiles.page.path;   // all schema paths share the repo-relative base
    const broken = { ...filled.writable, [pagePath]: "// hacked\n" };
    assert.throws(() => applyWrites(root, SCHEMA, broken), IllegalWriteError);
    // And if a guard were bypassed entirely, the verifier must still catch it:
    const before = hashTemplate(root, SCHEMA);
    writeFileSync(join(root, pagePath), "// bypassed the guard\n");
    const identity = verifyIdentity(root, SCHEMA, before);
    assert.equal(identity.ok, false);
    assert.deepEqual(identity.changed.map((c) => c.file), [pagePath]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("5. a missing photo yields the visible degraded state, never a silent silhouette", () => {
  const root = tempRoot();
  try {
    const { filled, identity } = runFill(root, withPhoto(SNEAKER));
    assert.equal(filled.assetPlan.degraded, true);
    assert.equal(filled.props.variants[0].src, null, "no substituted image path at all");
    assert.ok(filled.props.variants.slice(1).every((v) => v.src === null || !/silhouette/.test(v.src)));
    assert.equal(identity.ok, true);
    // BROKEN VARIANT: content whose asset belongs to the wrong category is rejected, not degraded silently.
    assert.throws(() => validateContent(SCHEMA, { ...SHIRT, products: [{ ...SHIRT.products[0], assetId: "footwear-01" }] }, LIB), ContentError);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("6. an undeclared content key is rejected (broken content variant)", () => {
  assert.throws(() => validateContent(SCHEMA, { ...SNEAKER, headline: "sneaky" }, LIB), ContentError);
  assert.throws(() => validateContent(SCHEMA, { ...SNEAKER, domain: "pottery" }, LIB), ContentError);
});

test("8. the generated content module matches the ProductPageContent contract", () => {
  // Part 5 exposed this: ProductPageContent uses plain strings and has no `products` field, but the first
  // renderer emitted { text } objects and put products inside `content`. Source-level contract check;
  // the real compile is Part 5's tsc step.
  const root = tempRoot();
  try {
    const { filled } = runFill(root, SHIRT);
    const mod = Object.values(filled.writable)[0];
    assert.match(mod, /import type \{ ProductPageContent \} from "@\/lib\/product-page"/);
    assert.match(mod, /export const content: ProductPageContent = \{/);
    assert.match(mod, /brand: "/, "brand must be a plain string, not an object");
    assert.doesNotMatch(mod, /brand: \{ text:/);
    assert.doesNotMatch(mod, /content: ProductPageContent = \{[^}]*products/s, "products is not a field of content");
    assert.match(mod, /export function ProductStory\(\)/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("9. every schema path shares one base (repo-relative)", () => {
  const base = dirname(SCHEMA.templateFiles.page.path);          // foundation/web/src/pages
  const app = base.split("/pages")[0];                            // foundation/web
  for (const path of SCHEMA.writableFiles) assert.ok(path.startsWith(app + "/"), `${path} must sit under ${app}`);
  for (const entry of Object.values(SCHEMA.templateFiles)) assert.ok(entry.path.startsWith("foundation/web/"), entry.path);
});

test("10. sizes are a slot: supplied sizes reach the props, absent sizes pass none", () => {
  const root = tempRoot();
  try {
    const withSizes = fill(root, SCHEMA, { ...SHIRT, sizes: ["S", "M", "L"] }, LIB);
    assert.deepEqual(withSizes.props.sizes, [{ label: "S" }, { label: "M" }, { label: "L" }]);
    const without = fill(root, SCHEMA, SHIRT, LIB);
    assert.deepEqual(without.props.sizes, []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("11. size objects pass through with their optional fields (old filler dropped them)", () => {
  const root = tempRoot();
  try {
    const withObjects = fill(root, SCHEMA, { ...SHIRT, sizes: ["S", { label: "M", price: 62, stock: 0 }] }, LIB);
    assert.deepEqual(withObjects.props.sizes, [{ label: "S" }, { label: "M", price: 62, stock: 0 }]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("7. two full passes, zero flips", () => {
  const once = [];
  for (let pass = 0; pass < 2; pass++) {
    const root = tempRoot();
    try {
      const { filled, identity } = runFill(root, SHIRT);
      once.push(JSON.stringify({ props: filled.props, plan: filled.assetPlan, changed: identity.changed, ok: identity.ok }));
    } finally { rmSync(root, { recursive: true, force: true }); }
  }
  assert.equal(once[0], once[1]);
});
