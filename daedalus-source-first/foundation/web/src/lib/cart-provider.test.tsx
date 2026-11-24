// @vitest-environment jsdom
// Rendered test for the frozen cart primitive. jsdom + testing-library are dev-only dependencies;
// the production bundle does not include them.
import { Component, type ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CartProvider, useCart } from "./cart";
import { CART_KEY } from "./cart-core";

function Probe() {
  const cart = useCart();
  return (
    <div>
      <span data-testid="count">{cart.count}</span>
      <span data-testid="total">{cart.total}</span>
      <button onClick={() => cart.add({ id: "p1", name: "Oxford", price: 59, size: "M" })}>add</button>
      <button onClick={() => cart.remove("p1", "M")}>remove</button>
    </div>
  );
}

class Boundary extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };
  static getDerivedStateFromError(error: Error) { return { message: error.message }; }
  render() { return this.state.message ? <p data-testid="error">{this.state.message}</p> : this.props.children; }
}

afterEach(cleanup);   // RTL does not auto-clean when vitest globals are off: without this, later tests see duplicate buttons

describe("CartProvider / useCart (rendered)", () => {
  it("adds and counts from a click", async () => {
    window.localStorage.clear();
    render(<CartProvider><Probe /></CartProvider>);
    expect(screen.getByTestId("count").textContent).toBe("0");
    await act(async () => { fireEvent.click(screen.getByText("add")); });
    await waitFor(() => expect(screen.getByTestId("count").textContent).toBe("1"));
    expect(screen.getByTestId("total").textContent).toBe("59");
  });

  it("removes from a click", async () => {
    window.localStorage.clear();
    render(<CartProvider><Probe /></CartProvider>);
    await act(async () => { fireEvent.click(screen.getByText("add")); });
    await waitFor(() => expect(screen.getByTestId("count").textContent).toBe("1"));
    await act(async () => { fireEvent.click(screen.getByText("remove")); });
    await waitFor(() => expect(screen.getByTestId("count").textContent).toBe("0"));
  });

  it("persists across a remount", async () => {
    window.localStorage.clear();
    const first = render(<CartProvider><Probe /></CartProvider>);
    await act(async () => { fireEvent.click(screen.getByText("add")); });
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(CART_KEY) ?? "[]")).toHaveLength(1));
    first.unmount();
    render(<CartProvider><Probe /></CartProvider>);
    await waitFor(() => expect(screen.getByTestId("count").textContent).toBe("1"));
  });

  it("explains itself when used outside the provider", () => {
    render(<Boundary><Probe /></Boundary>);
    expect(screen.getByTestId("error").textContent).toMatch(/must be used inside <CartProvider>/);
  });
});
