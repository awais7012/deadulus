import { useEffect, useMemo, useReducer, useState } from 'react';
import { products } from './data.js';
import ProductCard from './ProductCard.jsx';
import CartPanel from './CartPanel.jsx';

function cartReducer(state, action) {
  switch (action.type) {
    case 'add': {
      const existing = state.find(
        (line) => line.productId === action.productId && line.size === action.size
      );
      if (existing) {
        return state.map((line) =>
          line.productId === action.productId && line.size === action.size
            ? { ...line, quantity: line.quantity + 1 }
            : line
        );
      }
      return [
        ...state,
        { productId: action.productId, size: action.size, quantity: 1 },
      ];
    }
    case 'increase':
      return state.map((line) =>
        line.productId === action.productId && line.size === action.size
          ? { ...line, quantity: line.quantity + 1 }
          : line
      );
    case 'decrease':
      return state
        .map((line) =>
          line.productId === action.productId && line.size === action.size
            ? { ...line, quantity: line.quantity - 1 }
            : line
        )
        .filter((line) => line.quantity > 0);
    case 'remove':
      return state.filter(
        (line) => !(line.productId === action.productId && line.size === action.size)
      );
    case 'clear':
      return [];
    default:
      return state;
  }
}

export default function App() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [selectedSizes, setSelectedSizes] = useState({});
  const [cartOpen, setCartOpen] = useState(false);
  const [sizeHint, setSizeHint] = useState(null);

  // Close the cart panel with the Escape key.
  useEffect(() => {
    if (!cartOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setCartOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cartOpen]);

  const handleSelectSize = (productId, size) => {
    setSelectedSizes((prev) => ({ ...prev, [productId]: size }));
    setSizeHint((prev) => (prev === productId ? null : prev));
  };

  const handleAdd = (productId) => {
    const size = selectedSizes[productId];
    if (!size) {
      setSizeHint(productId);
      return;
    }
    dispatch({ type: 'add', productId, size });
    setSizeHint(null);
    setCartOpen(true);
  };

  const handleIncrease = (productId, size) =>
    dispatch({ type: 'increase', productId, size });

  const handleDecrease = (productId, size) =>
    dispatch({ type: 'decrease', productId, size });

  const handleRemove = (productId, size) =>
    dispatch({ type: 'remove', productId, size });

  const handleCheckout = () => {
    // Simple in-memory checkout: clear the cart and close the panel.
    dispatch({ type: 'clear' });
    setCartOpen(false);
  };

  const lines = useMemo(
    () =>
      cart
        .map((line) => {
          const product = products.find((p) => p.id === line.productId);
          if (!product) return null;
          return {
            productId: line.productId,
            size: line.size,
            quantity: line.quantity,
            name: product.name,
            brand: product.brand,
            price: product.price,
            accent: product.accent,
            imageLabel: product.imageLabel,
          };
        })
        .filter(Boolean),
    [cart]
  );

  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);

  return (
    <div className="app">
      <header className="site-header">
        <div className="container header-inner">
          <div className="brand-block">
            <span className="brand-mark" aria-hidden="true">
              👟
            </span>
            <div>
              <h1 className="brand-name">Kickstand</h1>
              <p className="brand-tagline">Sneakers that keep you moving.</p>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary cart-btn"
            onClick={() => setCartOpen(true)}
            aria-label={`Open cart, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
          >
            <span aria-hidden="true">🛒</span>
            <span className="cart-btn-label">Cart</span>
            <span className="cart-badge">{itemCount}</span>
          </button>
        </div>
      </header>

      <main className="container main-content">
        <section className="hero" aria-labelledby="hero-heading">
          <p className="hero-eyebrow">New season drop</p>
          <h2 id="hero-heading" className="hero-heading">
            Find your perfect pair
          </h2>
          <p className="hero-text">
            Eight hand-picked silhouettes, sizes 6–13. Choose a size, add to cart,
            and check out in seconds.
          </p>
        </section>

        <section aria-labelledby="grid-heading">
          <div className="section-head">
            <h2 id="grid-heading" className="section-title">
              Shop all sneakers
            </h2>
            <p className="section-count">{products.length} styles</p>
          </div>

          <div className="product-grid">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                selectedSize={selectedSizes[product.id]}
                onSelectSize={handleSelectSize}
                onAdd={handleAdd}
                hint={sizeHint === product.id}
              />
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <p>© {new Date().getFullYear()} Kickstand. All rights reserved.</p>
          <p className="footer-note">Free returns within 30 days.</p>
        </div>
      </footer>

      <CartPanel
        open={cartOpen}
        lines={lines}
        itemCount={itemCount}
        subtotal={subtotal}
        onClose={() => setCartOpen(false)}
        onIncrease={handleIncrease}
        onDecrease={handleDecrease}
        onRemove={handleRemove}
        onCheckout={handleCheckout}
      />
    </div>
  );
}
