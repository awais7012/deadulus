import { describe, expect, it } from "vitest";
import { AdapterError, toCatalogue, toChatMessages, toMetrics } from "@/lib/blocks/adapters";

describe("toCatalogue", () => {
  it("maps a valid product payload", () => {
    const result = toCatalogue([
      { id: 1, name: "Mug", description: "A mug", category: "Tableware", price: 28, currency: "USD", image_url: null },
    ]);
    expect(result).toEqual([
      { id: 1, name: "Mug", description: "A mug", category: "Tableware", price: 28, currency: "USD", imageUrl: null },
    ]);
  });

  it("rejects a non-array payload", () => {
    expect(() => toCatalogue({ id: 1 })).toThrow(AdapterError);
  });

  it("rejects a product without a name", () => {
    expect(() => toCatalogue([{ id: 1, price: 5 }])).toThrow(/no name/);
  });

  it("rejects a non-numeric price", () => {
    expect(() => toCatalogue([{ id: 1, name: "Mug", price: "free" }])).toThrow(/invalid price/);
  });

  it("treats an empty image_url as null", () => {
    expect(toCatalogue([{ id: 1, name: "Mug", price: 5, image_url: "" }])[0]?.imageUrl).toBeNull();
  });
});

describe("toMetrics", () => {
  it("maps metrics and series", () => {
    const result = toMetrics({
      metrics: [{ key: "records", label: "Records", value: 3 }],
      series: [{ label: "Commissions", value: 1 }],
    });
    expect(result.metrics[0]).toMatchObject({ key: "records", value: 3 });
    expect(result.series[0]).toEqual({ label: "Commissions", value: 1 });
  });

  it("rejects a payload missing series", () => {
    expect(() => toMetrics({ metrics: [] })).toThrow(/metrics and series/);
  });

  it("rejects a non-numeric metric value", () => {
    expect(() => toMetrics({ metrics: [{ key: "a", label: "A", value: "x" }], series: [] })).toThrow(/non-numeric/);
  });
});

describe("toChatMessages", () => {
  it("maps valid messages", () => {
    const result = toChatMessages([{ id: 1, role: "user", content: "hi" }]);
    expect(result).toEqual([{ id: 1, role: "user", content: "hi" }]);
  });

  it("rejects an invalid role", () => {
    expect(() => toChatMessages([{ id: 1, role: "system", content: "hi" }])).toThrow(/invalid role/);
  });
});
