import { useState, useMemo } from 'react';
import './App.css';

const PRODUCTS = [
  {
    id: 1,
    name: 'Ethiopia Yirgacheffe',
    roast: 'light',
    weight: '250g',
    price: 14.5,
    image: '☕',
    notes: 'Floral · Citrus · Honey',
  },
  {
    id: 2,
    name: 'Colombia Huila',
    roast: 'medium',
    weight: '250g',
    price: 12.0,
    image: '🫘',
    notes: 'Caramel · Red Apple · Cocoa',
  },
  {
    id: 3,
    name: 'Sumatra Mandheling',
    roast: 'dark',
    weight: '250g',
    price: 13.75,
    image: '🌰',
    notes: 'Earthy · Cedar · Dark Chocolate',
  },
  {
    id: 4,
    name: 'Kenya Nyeri AA',
    roast: 'light',
    weight: '250g',
    price: 16.25,
    image: '🍒',
    notes: 'Blackcurrant · Grapefruit',
  },
  {
    id: 5,
    name: 'Brazil Cerrado',
    roast: 'medium',
    weight: '500g',
    price: 18.0,
    image: '🥜',
    notes: 'Peanut · Milk Chocolate',
  },
  {
    id: 6,
    name: 'Guatemala Antigua',
    roast: 'medium',
    weight: '250g',
    price: 13.5,
    image: '🌋',
    notes: 'Spice · Cocoa · Orange',
  },
  {
    id: 7,
    name: 'Italian Espresso Blend',
    roast: 'dark',
    weight: '1kg',
    price: 32.0,
    image: '🔥',
    notes: 'Bold · Smoky · Molasses',
  },
  {
    id: 8,
    name: 'Decaf Swiss Water',
    roast: 'dark',
    weight: '250g',
    price: 12.75,
    image: '🌙',
    notes: 'Smooth · Nutty · Cocoa',
  },
];

const ROASTS = ['all', 'light', 'medium', 'dark'];

function App() {
  const [filter, setFilter] = useState('all');
  const [cart, setCart] = useState({});
  const [cartOpen, setCartOpen] = useState(false);

  const filtered = useMemo(
    () => (filter === 'all' ? PRODUCTS : PRODUCTS.filter((p) => p.roast === filter)),
    [filter]
  );

  const cartItems = useMemo(
    () =>
      Object.entries(cart)
        .map(([id, qty]) => {
          const product = PRODUCTS.find((p) => p.id === Number(id));
          return product ? { ...product, qty } : null;
        })
        .filter(Boolean),
    [cart]
  );

  const totalItems = cartItems.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cartItems.reduce((sum, item) => sum + item.qty * item.price, 0);

  const addToCart = (id) => {
    setCart((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
  };

  const increment = (id) => {
    setCart((prev) => ({ ...prev, [id]: prev[id] + 1 }));
  };

  const decrement = (id) => {
    setCart((prev) => {
      const next = { ...prev };
      if (next[id] <= 1) {
        delete next[id];
      } else {
        next[id] -= 1;
      }
      return next;
    });
  };

  const removeItem = (id) => {
    setCart((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="brand-mark">☕</span>
          <div>
            <h1>Roast &amp; Co.</h1>
            <p className="tagline">Small-batch coffee, roasted fresh</p>
          </div>
        </div>
        <button
          className="cart-button"
          onClick={() => setCartOpen((o) => !o)}
          aria-label="Toggle cart"
        >
          <span className="cart-icon">🛒</span>
          <span>Cart</span>
          {totalItems > 0 && <span className="cart-badge">{totalItems}</span>}
        </button>
      </header>

      <main className="main">
        <section className="filters" aria-label="Filter by roast level">
          {ROASTS.map((roast) => (
            <button
              key={roast}
              className={`chip ${filter === roast ? 'chip-active' : ''}`}
              onClick={() => setFilter(roast)}
            >
              {roast === 'all' ? 'All roasts' : `${roast[0].toUpperCase()}${roast.slice(1)} roast`}
            </button>
          ))}
        </section>

        <section className="grid" aria-label="Products">
          {filtered.map((product) => (
            <article key={product.id} className="card">
              <div className={`card-image roast-${product.roast}`}>
                <span className="card-emoji">{product.image}</span>
                <span className={`roast-tag roast-tag-${product.roast}`}>
                  {product.roast}
                </span>
              </div>
              <div className="card-body">
                <h3 className="card-title">{product.name}</h3>
                <p className="card-notes">{product.notes}</p>
                <div className="card-meta">
                  <span className="weight">{product.weight}</span>
                  <span className="price">${product.price.toFixed(2)}</span>
                </div>
                <button className="add-button" onClick={() => addToCart(product.id)}>
                  Add to cart
                </button>
              </div>
            </article>
          ))}
        </section>
      </main>

      <aside className={`cart-panel ${cartOpen ? 'cart-open' : ''}`} aria-label="Shopping cart">
        <div className="cart-header">
          <h2>Your cart</h2>
          <button className="close-button" onClick={() => setCartOpen(false)} aria-label="Close cart">
            ✕
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div className="cart-empty">
            <span className="empty-emoji">🫙</span>
            <p>Your cart is empty.</p>
            <p className="empty-hint">Add some beans to get started.</p>
          </div>
        ) : (
          <>
            <ul className="cart-list">
              {cartItems.map((item) => (
                <li key={item.id} className="cart-item">
                  <div className={`cart-thumb roast-${item.roast}`}>{item.image}</div>
                  <div className="cart-item-info">
                    <p className="cart-item-name">{item.name}</p>
                    <p className="cart-item-sub">
                      {item.weight} · ${item.price.toFixed(2)}
                    </p>
                    <div className="qty-controls">
                      <button
                        className="qty-btn"
                        onClick={() => decrement(item.id)}
                        aria-label={`Decrease quantity of ${item.name}`}
                      >
                        −
                      </button>
                      <span className="qty-value">{item.qty}</span>
                      <button
                        className="qty-btn"
                        onClick={() => increment(item.id)}
                        aria-label={`Increase quantity of ${item.name}`}
                      >
                        +
                      </button>
                      <button
                        className="remove-btn"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name} from cart`}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <div className="cart-item-total">
                    ${(item.qty * item.price).toFixed(2)}
                  </div>
                </li>
              ))}
            </ul>

            <div className="cart-footer">
              <div className="cart-total-row">
                <span>Total</span>
                <span className="cart-total">${totalPrice.toFixed(2)}</span>
              </div>
              <button className="checkout-button">Checkout</button>
            </div>
          </>
        )}
      </aside>

      {cartOpen && <div className="overlay" onClick={() => setCartOpen(false)} />}
    </div>
  );
}

export default App;
