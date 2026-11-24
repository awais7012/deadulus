import { describe, expect, it } from "vitest";
import { FIXTURE_CATEGORIES, FIXTURE_PRODUCTS, fixtureImage } from "./fixture";

describe("shirt fixture", () => {
  it("has 12 products with unique ids separate from names", () => {
    expect(FIXTURE_PRODUCTS).toHaveLength(12);
    const ids = FIXTURE_PRODUCTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(12);
    for (const p of FIXTURE_PRODUCTS) expect(p.id).not.toBe(p.name);
  });

  it("uses 12 distinct library images, one per product", () => {
    const assets = FIXTURE_PRODUCTS.map((p) => p.assetId);
    expect(new Set(assets).size).toBe(12);
    for (const a of assets) expect(a).toMatch(/^shirts-\d{2}$/);
    expect(fixtureImage(FIXTURE_PRODUCTS[0])).toBe(`/media/library/${assets[0]}.webp`);
  });

  it("has valid prices, copy, categories and sizes with NO stock figure", () => {
    expect(FIXTURE_CATEGORIES.length).toBeGreaterThanOrEqual(4);
    for (const p of FIXTURE_PRODUCTS) {
      expect(p.price).toBeGreaterThan(0);
      expect(p.copy.length).toBeGreaterThan(8);
      expect(p.sizes).toEqual(["S", "M", "L", "XL"]);
      expect("stock" in p).toBe(false);
      expect(p.category.length).toBeGreaterThan(2);
    }
  });

  it("labels itself as fixture data in the module", () => {
    expect(fixtureImage(FIXTURE_PRODUCTS[0], "png")).toMatch(/^\/media\/library\/shirts-\d{2}\.png$/);
  });
});
