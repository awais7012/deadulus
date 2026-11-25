import { Link, useParams } from "react-router-dom";
import { FIXTURE_PRODUCTS, fixtureImage } from "@/lib/shop/fixture";
import { useCart } from "@/lib/cart";

export function ProductPage() {
  const cart = useCart();
  const { id } = useParams();
  const product = FIXTURE_PRODUCTS.find((p) => p.id === id) ?? FIXTURE_PRODUCTS[0];
  return (
    <section style={{ padding: 16 }}>
      <h1 style={{ fontSize: 22, fontWeight: 600 }}>{product.name}</h1>
      <img src={fixtureImage(product)} alt={product.name} style={{ maxWidth: 320, width: "100%" }} />
      <p>{product.copy}</p>
      <p>${product.price.toFixed(2)}</p>
      <button type="button" onClick={() => cart.add({ id: product.id, name: product.name, price: product.price, size: "M" })}
              style={{ border: "1px solid #ccc", padding: "6px 10px" }}>
        Add to cart
      </button>
      <p><Link to="/store/shop">Back to shop</Link></p>
    </section>
  );
}
