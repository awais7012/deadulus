// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CartProvider } from "@/lib/cart";
import { ShopNavbar } from "@/components/blocks/shop-navbar";
import { ShopGridPage } from "./ShopGridPage";
import { FIXTURE_PRODUCTS } from "@/lib/shop/fixture";

afterEach(cleanup);

function Grid() {
  return (
    <CartProvider>
      <MemoryRouter basename="/p4" initialEntries={["/p4/store/shop"]}>
        <ShopNavbar brand="XYZ" basePath="/store" />
        <ShopGridPage />
      </MemoryRouter>
    </CartProvider>
  );
}
const cards = () => document.querySelectorAll("[data-card]").length;

describe("Shop grid", () => {
  it("renders all 12 fixture cards", () => {
    render(<Grid />);
    expect(cards()).toBe(12);
    expect(screen.getByText("12 shown")).toBeTruthy();
  });

  it("filters by category", () => {
    render(<Grid />);
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "flannel" } });
    const expected = FIXTURE_PRODUCTS.filter((p) => p.category === "flannel").length;
    expect(cards()).toBe(expected);
    expect(cards()).toBeLessThan(12);
  });

  it("searches by text and restores when cleared", () => {
    render(<Grid />);
    const input = screen.getByLabelText("Search");
    fireEvent.change(input, { target: { value: "oxford" } });
    expect(cards()).toBeLessThan(12);
    expect(cards()).toBe(FIXTURE_PRODUCTS.filter((p) => `${p.name} ${p.category} ${p.copy}`.toLowerCase().includes("oxford")).length);
    fireEvent.change(input, { target: { value: "" } });
    expect(cards()).toBe(12);
  });

  it("adds from a card and updates the navbar count", () => {
    render(<Grid />);
    const first = document.querySelector("[data-card]") as HTMLElement;
    fireEvent.click(within(first).getByRole("button", { name: /add to cart/i }));
    expect(screen.getByLabelText(/items in cart/).textContent).toBe("1");
  });

  it("shows an empty state when nothing matches", () => {
    render(<Grid />);
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "zzzz not a shirt" } });
    expect(cards()).toBe(0);
    expect(screen.getByText(/No shirts match/)).toBeTruthy();
  });
});
