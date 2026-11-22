import { describe, expect, it } from "vitest";
import { checkCompatibility, inferDomain } from "./semantics";

const pottery = [
  { id: 1, name: "Stoneware mug", category: "Tableware" },
  { id: 2, name: "Wide serving bowl", category: "Tableware" },
  { id: 3, name: "Studio apron", category: "Studio" },
  { id: 4, name: "Clay sampler", category: "Materials" },
  { id: 5, name: "Rib tool set", category: "Materials" },
  { id: 6, name: "Trimming wheel head", category: "Equipment" },
];

const dishes = [
  { id: 1, name: "Salmon nigiri", category: "Sushi", description: "Two slices of salmon over rice" },
  { id: 2, name: "Dragon roll", category: "Sushi", description: "Shrimp tempura roll" },
];

describe("semantic compatibility", () => {
  it("classifies domains by content", () => {
    expect(inferDomain(pottery[0])).toBe("homeware");
    expect(inferDomain(dishes[0])).toBe("food");
    expect(inferDomain({ name: "Untitled object" })).toBe("unknown");
  });

  it("rejects a pottery catalogue for a kaiten belt", () => {
    const result = checkCompatibility("block.sushi-conveyor", pottery);
    expect(result.ok).toBe(false);
    expect(result.rejected).toHaveLength(6);
    expect(result.accepted).toHaveLength(0);
  });

  it("rejects a pottery catalogue for the dish orbit showcase", () => {
    expect(checkCompatibility("block.dish-orbit-carousel", pottery).ok).toBe(false);
  });

  it("accepts a pottery catalogue for the generic product grid", () => {
    const result = checkCompatibility("block.product-catalogue", pottery);
    expect(result.ok).toBe(true);
    expect(result.accepted).toHaveLength(6);
  });

  it("accepts food data for food experiences, and flags unknown rows", () => {
    expect(checkCompatibility("block.sushi-conveyor", dishes).ok).toBe(true);
    const withUnknown = [...dishes, { id: 9, name: "Mystery item" }];
    const result = checkCompatibility("block.sushi-conveyor", withUnknown);
    expect(result.ok).toBe(false);
    expect(result.rejected[0].domain).toBe("unknown");
  });
});
