import assert from "node:assert/strict";
import { test } from "node:test";

import {
  advertisedSymbols,
  allowedImports,
  assemble,
  assembleSlots,
  contract,
  contractSlots,
  extractSlots,
  preflight,
  registry,
} from "../scripts/scaffold.mjs";

for (const arm of ["d1c-a", "d1c-b"]) {
  test(`preflight: every advertised symbol is in scope (${arm})`, () => {
    const assembled = assemble(arm, "<p>hello</p>");
    const advertised = advertisedSymbols(arm);
    const result = preflight(assembled, advertised);
    assert.equal(result.advertised, advertised.length);
    assert.ok(result.imported >= advertised.length);
  });

  test(`contract symbols come from the manifest (${arm})`, () => {
    const advertised = advertisedSymbols(arm);
    for (const name of registry.ui["src/components/ui/card.tsx"]) {
      assert.ok(advertised.includes(name), `card export ${name} must be advertised`);
    }
  });
}

test("card module advertises CardDescription (the D.1b defect)", () => {
  assert.ok(registry.ui["src/components/ui/card.tsx"].includes("CardDescription"));
  assert.ok(advertisedSymbols("d1c-a").includes("CardDescription"));
});

test("source-first arm adds the verified blocks; baseline does not", () => {
  assert.ok(advertisedSymbols("d1c-b").includes("ProductCatalogue"));
  assert.ok(advertisedSymbols("d1c-b").includes("MagneticButton"));
  assert.ok(!advertisedSymbols("d1c-a").includes("ProductCatalogue"));
});

test("preflight fails when a contract references an unavailable symbol", () => {
  const assembled = assemble("d1c-a", "<p>hello</p>");
  assert.throws(
    () => preflight(assembled, [...advertisedSymbols("d1c-a"), "CardSubtitle"]),
    /advertised symbols not imported: CardSubtitle/,
  );
});

test("contract text includes the exact Card symbols and unsupported-prop guards", () => {
  const text = contract("d1c-a", "build a restaurant");
  assert.match(text, /CardDescription/);
  assert.match(text, /no severity/);
  assert.match(text, /no count/);
});

// ---- Gate D.1e: the two fixes ----

test("Fix 2: fence-tolerant parsing handles a block without an opening fence (D1d-B repair format)", () => {
  const text = [
    "HERO:",
    "```tsx",
    "<div><h1>Welcome</h1><p>Hello there world</p><Button>Go</Button></div>",
    "```",
    "CATALOGUE:",
    "<ProductCatalogue items={catalogue.items} status={catalogue.status} />",
    "```",
  ].join("\n");
  const slots = extractSlots(text);
  assert.ok(slots.hero.includes("<h1>Welcome</h1>"));
  assert.ok(slots.catalogue.startsWith("<ProductCatalogue"));
  assert.ok(!slots.catalogue.includes("```"));
});

test("Fix 2: fence-tolerant parsing handles two properly fenced blocks", () => {
  const text = "HERO:\n```tsx\n<h1>Hi</h1>\n```\nCATALOGUE:\n```tsx\n<p>x</p>\n```";
  const slots = extractSlots(text);
  assert.equal(slots.hero, "<h1>Hi</h1>");
  assert.equal(slots.catalogue, "<p>x</p>");
});

test("Fix 1: D1e contracts state exact types (numeric strength/maxDistance, ready status, string|null error)", () => {
  const b = contractSlots("d1e-b", "build a restaurant");
  assert.match(b, /strength\?: number/);
  assert.match(b, /maxDistance\?: number/);
  assert.match(b, /NUMBERS/);
  assert.match(b, /status === "ready"/);
  assert.match(b, /error: string \| null/);
  assert.match(b, /imageUrl\?: string \| null/);
});

test("D1e arms: preflight passes and source-first imports the blocks", () => {
  for (const arm of ["d1e-a", "d1e-b"]) {
    const assembled = assembleSlots(arm, { hero: "<h1>x</h1>", catalogue: "<p>y</p>" });
    preflight(assembled, advertisedSymbols(arm));
  }
  assert.equal(advertisedSymbols("d1e-a").length, 20);
  assert.equal(advertisedSymbols("d1e-b").length, 22);
  assert.ok(advertisedSymbols("d1e-b").includes("ProductCatalogue"));
  assert.ok(!advertisedSymbols("d1e-a").includes("ProductCatalogue"));
});
