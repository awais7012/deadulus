import assert from "node:assert/strict";
import { test } from "node:test";

import {
  advertisedSymbols,
  allowedImports,
  assemble,
  contract,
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
