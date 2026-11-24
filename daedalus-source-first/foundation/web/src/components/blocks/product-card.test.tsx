// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ProductCard, formatPrice } from "./product-card";

afterEach(cleanup);

const product = { id: "shirt-01", name: "Everyday Oxford", price: 59 };

describe("ProductCard", () => {
  it("renders the name, a 2-decimal price and a base-relative image", () => {
    render(<ProductCard product={product} imageSrc="/media/library/shirts-01.webp" base="/p3/" onAdd={() => {}} />);
    expect(screen.getByText("Everyday Oxford")).toBeTruthy();
    expect(screen.getByText("$59.00")).toBeTruthy();
    const img = screen.getByAltText("Everyday Oxford") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("/p3/media/library/shirts-01.webp");
  });

  it("shows size chips only when sizes are supplied", () => {
    const { unmount } = render(<ProductCard product={product} imageSrc="/x.webp" sizes={["S", "M", "L", "XL"]} onAdd={() => {}} />);
    expect(screen.getByText("XL")).toBeTruthy();
    unmount();
    render(<ProductCard product={product} imageSrc="/x.webp" onAdd={() => {}} />);
    expect(screen.queryByText("S")).toBeNull();
  });

  it("calls onAdd exactly once per click and reflects the added state", () => {
    const onAdd = vi.fn();
    render(<ProductCard product={product} imageSrc="/x.webp" onAdd={onAdd} added />);
    fireEvent.click(screen.getByRole("button", { name: /added|add to cart/i }));
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(screen.getByText("ADDED")).toBeTruthy();
  });

  it("formats prices with two decimals", () => {
    expect(formatPrice(59)).toBe("$59.00");
    expect(formatPrice(5.5)).toBe("$5.50");
  });
});
