// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CartProvider, useCart } from "@/lib/cart";
import { ShopCartPage } from "./ShopCartPage";
import { ShopAdminCartPage } from "./ShopAdminCartPage";

afterEach(cleanup);

function Seed() {
  const cart = useCart();
  return (
    <button onClick={() => cart.add({ id: "shirt-01", name: "Everyday Oxford", price: 59, size: "M" })}>seed</button>
  );
}
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <MemoryRouter basename="/p5" initialEntries={["/p5/store/cart"]}>{children}<Seed /></MemoryRouter>
    </CartProvider>
  );
}

describe("cart page", () => {
  it("shows the empty state", () => {
    render(<Shell><ShopCartPage /></Shell>);
    expect(screen.getByText(/Your cart is empty/)).toBeTruthy();
  });

  it("renders a line, quantity controls, removal and the total", () => {
    render(<Shell><ShopCartPage /></Shell>);
    fireEvent.click(screen.getByText("seed"));
    expect(screen.getByText("Everyday Oxford")).toBeTruthy();
    expect(screen.getByText("Total $59.00")).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/increase Everyday Oxford/));
    expect(screen.getByText("Total $118.00")).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/decrease Everyday Oxford/));
    expect(screen.getByText("Total $59.00")).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/remove Everyday Oxford/));
    expect(screen.getByText(/Your cart is empty/)).toBeTruthy();
  });
});

describe("admin cart demo", () => {
  it("reads the same cart and states its scope", () => {
    render(<Shell><ShopAdminCartPage /></Shell>);
    fireEvent.click(screen.getByText("seed"));
    expect(screen.getByText(/demo, same browser only/)).toBeTruthy();
    expect(screen.getByText("Everyday Oxford")).toBeTruthy();
    expect(screen.getByText("Total $59.00")).toBeTruthy();
  });
});
