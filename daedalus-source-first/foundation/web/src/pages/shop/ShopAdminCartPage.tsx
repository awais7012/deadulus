import { Link } from "react-router-dom";
import { useCart } from "@/lib/cart";

export function ShopAdminCartPage() {
  const cart = useCart();
  return (
    <section className="mx-auto w-full max-w-4xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Admin — cart</h1>
      <p data-demo-scope="true" className="py-3 text-sm text-muted-foreground">
        demo, same browser only; a real admin view needs a backend
      </p>
      {cart.lines.length === 0 ? (
        <p data-empty="true" className="py-6 text-sm text-muted-foreground">This browser’s cart is empty.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead><tr className="border-b border-border text-left text-muted-foreground">
            <th className="py-2">Product</th><th>Size</th><th>Qty</th><th>Price</th><th className="text-right">Line</th>
          </tr></thead>
          <tbody>
            {cart.lines.map((l) => (
              <tr key={`${l.id}-${l.size ?? ""}`} data-admin-line={l.id} className="border-b border-border">
                <td className="py-2">{l.name}</td>
                <td>{l.size ?? "—"}</td>
                <td data-admin-qty="true">{l.qty}</td>
                <td>${l.price.toFixed(2)}</td>
                <td className="text-right">${(l.price * l.qty).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p data-total="true" className="py-3 text-right text-sm font-semibold">Total ${cart.total.toFixed(2)}</p>
      <Link to="/store/cart" className="text-sm underline-offset-4 hover:underline">Back to cart</Link>
    </section>
  );
}
