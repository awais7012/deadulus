import { useState, useMemo } from 'react';
import { PRODUCTS } from './data/products';
import Header from './components/Header';
import FilterChips from './components/FilterChips';
import ProductCard from './components/ProductCard';
import CartPanel from './components/CartPanel';
import Toast from './components/Toast';

export default function App() {
  const [activeFilter, setActiveFilter] = useState('all');
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const filteredProducts = useMemo(() => {
    if (activeFilter === 'all') return PRODUCTS;
    return PRODUCTS.filter((p) => p.roast === activeFilter);
  }, [activeFilter]);

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.qty * item.price, 0);

  const showToast = (message) => {
    setToast({ id: Date.now(), message });
  };

  const addToCart = (product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
    showToast(`${product.name} added to cart`);
  };

  const increaseQty = (id) => {
    setCart((prev) =>
      prev.map((item) => (item.id === id ? { ...item, qty: item.qty + 1 } : item))
    );
  };

  const decreaseQty = (id) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty: item.qty - 1 } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const removeItem = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const clearCart = () => setCart([]);

  return (
    <div className="app">
      <Header cartCount={cartCount} onCartClick={() => setCartOpen(true)} />

      <main className="main">
        <section className="hero">
          <p className="hero-eyebrow">Small-batch · Roasted weekly</p>
          <h1 className="hero-title">Roast &amp; Ritual Coffee Co.</h1>
          <p className="hero-subtitle">
            Single-origin beans, roasted in small batches and shipped within 48
            hours of the roast. Find your perfect cup.
          </p>
        </section>

        <FilterChips activeFilter={activeFilter} onChange={setActiveFilter} />

        <section className="product-grid" key={activeFilter}>
          {filteredProducts.map((product, i) => (
            <ProductCard
              key={product.id}
              product={product}
              index={i}
              onAddToCart={addToCart}
            />
          ))}
        </section>
      </main>

      <footer className="footer">
        <p>☕ Roast &amp; Ritual Coffee Co. — Brewed with care.</p>
      </footer>

      <CartPanel
        isOpen={cartOpen}
        cart={cart}
        total={cartTotal}
        onClose={() => setCartOpen(false)}
        onIncrease={increaseQty}
        onDecrease={decreaseQty}
        onRemove={removeItem}
        onClear={clearCart}
      />

      {toast && (
        <Toast key={toast.id} message={toast.message} onDone={() => setToast(null)} />
      )}
    </div>
  );
}
