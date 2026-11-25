import { Link } from "react-router-dom";
import { useCart } from "@/lib/cart";

export function CartPage() {
  const cart = useCart();
  if (cart.lines.length === 0) {
    return (
      <section style={{ padding: 16 }}>
        <h1 style={{ fontSize: 22, fontWeight: 600 }}>Cart</h1>
        <p>Your cart is empty.</p>
        <Link to="/store/shop">Browse shirts</Link>
      </section>
    );
  }
  return (
    <section style={{ padding: 16 }}>
      <h1 style={{ fontSize: 22, fontWeight: 600 }}>Cart</h1>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {cart.lines.map((line) => (
          <li key={`${line.id}-${line.size ?? ""}`} data-line={line.id}
              style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 0", flexWrap: "wrap" }}>
            <span>{line.name}</span>
            <button type="button" aria-label={`decrease ${line.name}`} onClick={() => cart.setQuantity(line.id, line.size, line.qty - 1)}>−</button>
            <span data-qty="true">{line.qty}</span>
            <button type="button" aria-label={`increase ${line.name}`} onClick={() => cart.setQuantity(line.id, line.size, line.qty + 1)}>+</button>
            <span>${(line.price * line.qty).toFixed(2)}</span>
          </li>
        ))}
      </ul>
      <p data-total="true" style={{ fontWeight: 600 }}>Total ${cart.total.toFixed(2)}</p>
      <p><Link to="/store/shop">Continue shopping</Link></p>
    </section>
  );
}
