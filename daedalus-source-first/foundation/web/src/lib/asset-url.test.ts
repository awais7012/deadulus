import { describe, expect, it } from "vitest";
import { resolveAsset } from "./asset-url";

describe("resolveAsset", () => {
  it("prefixes root-absolute paths with the page base", () => {
    expect(resolveAsset("/media/library/shirts-01.webp", "/p9/")).toBe("/p9/media/library/shirts-01.webp");
    expect(resolveAsset("/media/library/shirts-01.webp", "/")).toBe("/media/library/shirts-01.webp");
  });
  it("leaves absolute URLs and data URIs alone", () => {
    expect(resolveAsset("https://example.com/a.png", "/p9/")).toBe("https://example.com/a.png");
    expect(resolveAsset("data:image/png;base64,AAA", "/p9/")).toBe("data:image/png;base64,AAA");
  });
  it("is idempotent and tolerates missing values", () => {
    expect(resolveAsset("/p9/media/a.webp", "/p9/")).toBe("/p9/media/a.webp");
    expect(resolveAsset(null, "/p9/")).toBe(null);
    expect(resolveAsset("media/a.webp", "/p9/")).toBe("/p9/media/a.webp");
  });
});
