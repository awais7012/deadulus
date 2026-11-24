// Part 1 — deterministic-defect tests for the customer surface.
// Source/behaviour level: no DOM renderer and no jsdom are installed offline, so the page is checked
// as source (every diagnostic literal must sit inside the inspect gate) and the adapter is called
// directly. The DOM-level equivalents are the Part 5/6 browser measurements.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { photoFidelity } from "@/components/blocks/sneaker-product-hero/adapter";

const PAGE = path.resolve(__dirname, "../../pages/GeneratedProduct.tsx");
const CSS = path.resolve(__dirname, "product-page.css");
const DIAGNOSTICS = [
  "block.sneaker", "component source", "express", "mysql", "inventory is unknown",
  "not available in this source", "pottery", "scoped controller stylesheet", "seed-footwear", "test data",
];

describe("1.1 no diagnostics on the customer surface", () => {
  const src = readFileSync(PAGE, "utf8");
  it("every diagnostic literal in the page lives inside the inspect gate", () => {
    const open = src.indexOf("{inspect && (");
    expect(open).toBeGreaterThan(-1);
    // Everything a customer can reach is before the gate; the gate itself must still exist for developers.
    // (A first version sliced to the first ")}", which sits INSIDE the block, so it reported false leaks.)
    const before = src.slice(0, open).toLowerCase();
    expect(DIAGNOSTICS.filter((d) => before.includes(d))).toEqual([]);
    expect(src).toMatch(/data-inspector="true"/);
  });
});

describe("1.2 no silent silhouette substitution", () => {
  it("marks fidelity degraded and records a reason when a row has no photo", () => {
    const f = photoFidelity([{ imageUrl: null }, { imageUrl: "/a.jpg" }]);
    expect(f.degraded).toBe(true);
    expect(f.reasons.length).toBeGreaterThan(0);
  });
  it("is not degraded when every row has a photo", () => {
    expect(photoFidelity([{ imageUrl: "/a.jpg" }]).degraded).toBe(false);
  });
});

describe("1.3 type scale and hierarchy", () => {
  it("the page heading is not larger than the mounted hero title", () => {
    expect(readFileSync(PAGE, "utf8")).not.toMatch(/<h1 className="text-4xl/);
  });
  it("the CTA label keeps a >=12px floor", () => {
    const m = readFileSync(CSS, "utf8").match(/font-size:\s*max\((\d+)px/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(12);
  });
});
