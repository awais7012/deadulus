import { useState, useMemo } from 'react';
import './App.css';

const PRODUCTS = [
  {
    id: 1,
    name: 'Ethiopia Yirgacheffe',
    roast: 'light',
    weight: '250g',
    price: 18.5,
    image: '🌿',
  },
  {
    id: 2,
    name: 'Colombia Huila',
    roast: 'medium',
    weight: '250g',
    price: 16.0,
    image: '☕',
  },
  {
    id: 3,
    name: 'Sumatra Mandheling',
    roast: 'dark',
    weight: '250g',
    price: 17.5,
    image: '🌰',
  },
  {
    id: 4,
    name: 'Kenya AA Nyeri',
    roast: 'light',
    weight: '500g',
    price: 28.0,
    image: '🍃',
  },
  {
    id: 5,
    name: 'Brazil Santos',
    roast: 'medium',
    weight: '500g',
    price: 24.5,
    image: '🫘',
  },
  {
    id: 6,
    name: 'Guatemala Antigua',
    roast: 'dark',
    weight: '250g',
    price: 19.0,
    image: '🔥',
  },
  {
    id: 7,
    name: 'Costa Rica Tarrazú',
    roast: 'light',
    weight: '250g',
    price: 20.0,
    image: '🌱',
  },
  {
    id: 8,
    name: 'Decaf Espresso Blend',
    roast: 'dark',
    weight: '500g',
    price: 22.0,
    image: '🌙',
  },
];

const ROAST_FILTERS = ['all', 'light', 'medium', 'dark'];

function App() {
  const [activeFilter, setActiveFilter] = useState('all');
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);

  const filteredProducts = useMemo(() => {
    if (activeFilter === 'all') return PRODUCTS;
    return PRODUCTS.filter((p) => p.roast === activeFilter);
  }, [activeFilter]);

  const addToCart = (product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const increaseQty = (id) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, quantity: item.quantity + 1 } : item
      )
    );
  };

  const decreaseQty = (id) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, quantity: item.quantity - 1 } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeItem = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-icon">☕</span>
            <div>
              <h1>Roast &amp; Co.</h1>
              <p className="tagline">Freshly roasted, delivered to your door</p>
            </div>
          </div>
          <button
            className="cart-toggle"
            onClick={() => setCartOpen((o) => !o)}
            aria-label="Toggle cart"
          >
            <span className="cart-icon">🛒</span>
            {totalItems > 0 && <span className="cart-badge">{totalItems}</span>}
          </button>
        </div>
      </header>

      <main className="main">
        <section className="filters">
          <h2 className="section-title">Shop by roast</h2>
          <div className="chips">
            {ROAST_FILTERS.map((filter) => (
              <button
                key={filter}
                className={`chip ${activeFilter === filter ? 'active' : ''}`}
                onClick={() => setActiveFilter(filter)}
              >
                {filter === 'all'
                  ? 'All'
                  : filter.charAt(0).toUpperCase() + filter.slice(1)}
              </button>
            ))}
          </div>
        </section>

        <section className="grid">
          {filteredProducts.map((product) => (
            <article key={product.id} className="card">
              <div className="card-image" aria-hidden="true">
                {product.image}
              </div>
              <div className="card-body">
                <h3 className="card-name">{product.name}</h3>
                <div className="card-meta">
                  <span className={`roast-tag roast-${product.roast}`}>
                    {product.roast}
                  </span>
                  <span className="weight">{product.weight}</span>
                </div>
                <div className="card-footer">
                  <span className="price">${product.price.toFixed(2)}</span>
                  <button
                    className="add-btn"
                    onClick={() => addToCart(product)}
                  >
                    Add to cart
                  </button>
                </div>
              </div>
            </article>
          ))}
          {filteredProducts.length === 0 && (
            <p className="empty-grid">No products match this roast level.</p>
          )}
        </section>
      </main>

      <aside className={`cart-panel ${cartOpen ? 'open' : ''}`}>
        <div className="cart-header">
          <h2>Your Cart</h2>
          <button
            className="close-btn"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart"
          >
            ✕
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="cart-empty">
            <span className="empty-icon">🛒</span>
            <p>Your cart is empty</p>
            <p className="empty-sub">Add some coffee to get started!</p>
          </div>
        ) : (
          <>
            <ul className="cart-list">
              {cart.map((item) => (
                <li key={item.id} className="cart-item">
                  <div className="cart-item-image" aria-hidden="true">
                    {item.image}
                  </div>
                  <div className="cart-item-info">
                    <div className="cart-item-top">
                      <span className="cart-item-name">{item.name}</span>
                      <button
                        className="remove-btn"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                      >
                        ✕
                      </button>
                    </div>
                    <span className="cart-item-meta">
                      {item.roast} · {item.weight}
                    </span>
                    <div className="cart-item-bottom">
                      <div className="qty-controls">
                        <button
                          className="qty-btn"
                          onClick={() => decreaseQty(item.id)}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className="qty-value">{item.quantity}</span>
                        <button
                          className="qty-btn"
                          onClick={() => increaseQty(item.id)}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>
                      <span className="cart-item-price">
                        ${(item.price * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="cart-footer">
              <div className="total-row">
                <span>Total</span>
                <span className="total-price">${totalPrice.toFixed(2)}</span>
              </div>
              <button className="checkout-btn">Checkout</button>
            </div>
          </>
        )}
      </aside>

      {cartOpen && (
        <div className="overlay" onClick={() => setCartOpen(false)} />
      )}
    </div>
  );
}

export default App;
