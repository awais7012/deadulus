import { Link, Navigate, Route, Routes } from "react-router-dom";
import { useCart } from "@/lib/cart";
import { ShopGrid } from "@/pages/ShopGrid";
import { ProductPage } from "@/pages/ProductPage";
import { CartPage } from "@/pages/CartPage";

export default function App() {
  const cart = useCart();
  return (
    <div style={{ minHeight: "100vh", fontFamily: "system-ui, sans-serif" }}>
      <nav style={{ display: "flex", gap: 16, padding: "12px 16px", borderBottom: "1px solid #ddd" }}>
        <Link to="/store/shop">Shop</Link>
        <Link to="/store/cart">Cart {cart.count}</Link>
      </nav>
      <Routes>
        <Route path="/" element={<Navigate to="/store/shop" replace />} />
        <Route path="/store/shop" element={<ShopGrid />} />
        <Route path="/store/product/:id" element={<ProductPage />} />
        <Route path="/store/cart" element={<CartPage />} />
      </Routes>
    </div>
  );
}
