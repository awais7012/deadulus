import { describe, expect, it } from "vitest";
import { routerBase, withBase } from "./router-base";

describe("routerBase", () => {
  it("normalises the runtime base", () => {
    expect(routerBase("/")).toBe("/");
    expect(routerBase("/p3/")).toBe("/p3");
    expect(routerBase("/p3")).toBe("/p3");
    expect(routerBase("")).toBe("/");
  });
  it("joins paths onto the base", () => {
    expect(withBase("/shop", "/p3")).toBe("/p3/shop");
    expect(withBase("shop", "/p3")).toBe("/p3/shop");
    expect(withBase("/shop", "/")).toBe("/shop");
  });
});
