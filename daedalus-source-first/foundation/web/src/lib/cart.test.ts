import { describe, expect, it } from "vitest";
import {
  CART_KEY, addItem, clearCart, loadCart, parseCart, removeItem, saveCart, setQuantity, summarise,
  type CartLine, type StorageLike,
} from "./cart-core";

function memory(seed?: string): StorageLike & { dump(): string | null } {
  let value: string | null = seed ?? null;
  return {
    getItem: (k) => (k === CART_KEY ? value : null),
    setItem: (k, v) => { if (k === CART_KEY) value = v; },
    removeItem: (k) => { if (k === CART_KEY) value = null; },
    dump: () => value,
  };
}
const shirt = { id: "p1", name: "Oxford", price: 59 };

describe("cart primitive", () => {
  it("adds a line", () => {
    const lines = addItem([], { ...shirt, size: "M" });
    expect(lines).toEqual([{ ...shirt, size: "M", qty: 1, image: undefined }]);
    expect(summarise(lines)).toEqual({ count: 1, total: 59 });
  });

  it("merges the same product and size, and keeps different sizes apart", () => {
    let lines = addItem([], { ...shirt, size: "M" });
    lines = addItem(lines, { ...shirt, size: "M" });
    lines = addItem(lines, { ...shirt, size: "L" });
    expect(lines).toHaveLength(2);
    expect(lines.find((l) => l.size === "M")?.qty).toBe(2);
    expect(summarise(lines)).toEqual({ count: 3, total: 177 });
  });

  it("removes a line", () => {
    const lines = removeItem(addItem([], { ...shirt, size: "M" }), shirt.id, "M");
    expect(lines).toEqual([]);
  });

  it("sets quantity and drops the line at zero", () => {
    const lines = addItem([], { ...shirt, size: "M" });
    expect(setQuantity(lines, shirt.id, "M", 3)[0].qty).toBe(3);
    expect(setQuantity(lines, shirt.id, "M", 0)).toEqual([]);
  });

  it("persists across a simulated reload", () => {
    const storage = memory();
    saveCart(storage, addItem([], { ...shirt, size: "M" }));
    const reloaded = loadCart(storage);              // a fresh provider reading the same storage
    expect(reloaded).toHaveLength(1);
    expect(reloaded[0].qty).toBe(1);
  });

  it("tolerates corrupt and foreign localStorage", () => {
    expect(parseCart("{not json")).toEqual([]);
    expect(parseCart('{"a":1}')).toEqual([]);
    expect(parseCart('[{"id":"x","name":"y","price":"free","qty":1}]')).toEqual([]);
    expect(loadCart(memory("[]"))).toEqual([]);
    const broken: StorageLike = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); }, removeItem: () => {} };
    expect(loadCart(broken)).toEqual([]);
    expect(() => saveCart(broken, [])).not.toThrow();
  });

  it("empty cart has zero count and total", () => {
    expect(summarise(clearCart())).toEqual({ count: 0, total: 0 });
  });
});
