// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CartProvider, useCart } from "@/lib/cart";
import { ShopNavbar } from "./shop-navbar";
import { ShopFooter } from "./shop-footer";

afterEach(cleanup);

function Add() {
  const cart = useCart();
  return <button onClick={() => cart.add({ id: "shirt-01", name: "Everyday Oxford", price: 59, size: "M" })}>seed</button>;
}

function Chrome() {
  return (
    <CartProvider>
      <MemoryRouter basename="/p3" initialEntries={["/p3/shop"]}>
        <ShopNavbar brand="XYZ" />
        <ShopFooter brand="XYZ" />
        <Add />
      </MemoryRouter>
    </CartProvider>
  );
}

describe("shop chrome under a page base", () => {
  it("renders links that keep the /p3 base", () => {
    render(<Chrome />);
    const href = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
    expect(href("Shop")).toBe("/p3/shop");
    expect(href("Cart")).toBe("/p3/cart");
    // The index route may render as "/p3" or "/p3/" depending on the router version; both are base-correct.
    for (const name of ["Home", "XYZ"]) expect(href(name)).toMatch(/^\/p3\/?$/);
  });

  it("shows the cart count and updates it after an add", () => {
    render(<Chrome />);
    const badge = () => screen.getByLabelText(/items in cart/).textContent;
    expect(badge()).toBe("0");
    fireEvent.click(screen.getByText("seed"));
    expect(badge()).toBe("1");
  });

  it("carries the demo notice in the footer", () => {
    render(<Chrome />);
    expect(screen.getByText(/no payment is processed/i)).toBeTruthy();
  });
});
