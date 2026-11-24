import { Link } from "react-router-dom";
import { useCart } from "@/lib/cart";

const money = (n: number) => `$${n.toFixed(2)}`;

export function ShopCartPage() {
  const cart = useCart();
  if (cart.lines.length === 0) {
    return (
      <section className="mx-auto w-full max-w-3xl px-6 py-10">
        <h1 className="text-2xl font-semibold">Cart</h1>
        <p data-empty="true" className="py-6 text-sm text-muted-foreground">Your cart is empty.</p>
        <Link to="/store/shop" className="text-sm underline-offset-4 hover:underline">Browse shirts</Link>
      </section>
    );
  }
  return (
    <section className="mx-auto w-full max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Cart</h1>
      <ul data-cart-lines="true" className="divide-y divide-border py-4">
        {cart.lines.map((line) => (
          <li key={`${line.id}-${line.size ?? ""}`} data-line={line.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <span data-name="true" className="flex-1 font-medium">{line.name}</span>
            {line.size ? <span data-size="true" className="text-muted-foreground">Size {line.size}</span> : null}
            <span data-price="true" className="text-muted-foreground">{money(line.price)}</span>
            <span className="flex items-center gap-1">
              <button aria-label={`decrease ${line.name}`} className="rounded border border-border px-2"
                      onClick={() => cart.setQuantity(line.id, line.size, line.qty - 1)}>−</button>
              <span data-qty="true" className="min-w-6 text-center">{line.qty}</span>
              <button aria-label={`increase ${line.name}`} className="rounded border border-border px-2"
                      onClick={() => cart.setQuantity(line.id, line.size, line.qty + 1)}>+</button>
            </span>
            <button aria-label={`remove ${line.name}`} className="text-xs text-muted-foreground underline-offset-4 hover:underline"
                    onClick={() => cart.remove(line.id, line.size)}>Remove</button>
            <span data-line-total="true" className="w-20 text-right">{money(line.price * line.qty)}</span>
          </li>
        ))}
      </ul>
      <p data-total="true" className="py-2 text-right text-sm font-semibold">Total {money(cart.total)}</p>
      <div className="flex flex-wrap items-center gap-4 pt-4 text-sm">
        <Link to="/store/admin/cart" className="underline-offset-4 hover:underline">View as admin (demo)</Link>
        <Link to="/store/shop" className="text-muted-foreground underline-offset-4 hover:underline">Continue shopping</Link>
      </div>
      <p className="pt-6 text-xs text-muted-foreground">
        Demo cart — items are kept in this browser only. No payment is processed and no order is placed.
      </p>
    </section>
  );
}
