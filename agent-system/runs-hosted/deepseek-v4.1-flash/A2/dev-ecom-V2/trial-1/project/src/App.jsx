import { useReducer, useState, useMemo, useEffect, useRef } from 'react';
import { products, categories } from './data';
import './index.css';

function cartReducer(state, action) {
  switch (action.type) {
    case 'add': {
      const key = `${action.id}-${action.size}`;
      const existing = state.find((i) => i.key === key);
      if (existing) {
        return state.map((i) =>
          i.key === key ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...state, { key, id: action.id, size: action.size, qty: 1 }];
    }
    case 'increment':
      return state.map((i) =>
        i.key === action.key ? { ...i, qty: i.qty + 1 } : i
      );
    case 'decrement':
      return state.map((i) =>
        i.key === action.key && i.qty > 1 ? { ...i, qty: i.qty - 1 } : i
      );
    case 'remove':
      return state.filter((i) => i.key !== action.key);
    case 'clear':
      return [];
    default:
      return state;
  }
}

function formatMoney(n) {
  return `$${(Number(n) || 0).toFixed(2)}`;
}

function App() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [activeCategory, setActiveCategory] = useState('All');
  const [selectedSizes, setSelectedSizes] = useState({});
  const [sizeErrors, setSizeErrors] = useState({});
  const [form, setForm] = useState({ name: '', email: '' });
  const [formErrors, setFormErrors] = useState({});
  const [menuOpen, setMenuOpen] = useState(false);

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = cart.reduce((sum, i) => {
    const p = products.find((pr) => pr.id === i.id);
    return sum + (p ? p.price * i.qty : 0);
  }, 0);

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return products;
    return products.filter((p) => p.brand === activeCategory);
  }, [activeCategory]);

  const cartRef = useRef(null);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') {
        if (checkoutOpen) setCheckoutOpen(false);
        else if (cartOpen) setCartOpen(false);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cartOpen, checkoutOpen]);

  function handleSizeSelect(productId, size) {
    setSelectedSizes((prev) => ({ ...prev, [productId]: size }));
    setSizeErrors((prev) => ({ ...prev, [productId]: false }));
  }

  function handleAddToCart(product) {
    const size = selectedSizes[product.id];
    if (!size) {
      setSizeErrors((prev) => ({ ...prev, [product.id]: true }));
      return;
    }
    dispatch({ type: 'add', id: product.id, size });
  }

  function openCheckout() {
    if (cart.length === 0) return;
    setCheckoutOpen(true);
    setOrderPlaced(false);
    setForm({ name: '', email: '' });
    setFormErrors({});
  }

  function validateForm() {
    const errors = {};
    if (!form.name.trim()) errors.name = 'Please enter your name.';
    if (!form.email.trim()) {
      errors.email = 'Please enter your email.';
    } else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) {
      errors.email = 'Please enter a valid email address.';
    }
    return errors;
  }

  function handlePlaceOrder(e) {
    e.preventDefault();
    const errors = validateForm();
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setOrderPlaced(true);
    dispatch({ type: 'clear' });
  }

  function handleBlur(field) {
    const errors = validateForm();
    setFormErrors((prev) => ({ ...prev, [field]: errors[field] }));
  }

  return (
    <div className="app">
      <header className="header">
        <div className="container header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">👟</span>
            <span className="brand-name">SoleMate</span>
          </div>

          <nav className="nav-desktop" aria-label="Main">
            <a href="#shop">Shop</a>
            <a href="#about">About</a>
            <a href="#contact">Contact</a>
          </nav>

          <div className="header-actions">
            <button
              className="menu-btn"
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              ☰
            </button>
            <button
              className="cart-btn"
              onClick={() => setCartOpen(true)}
              aria-label={`Open cart, ${cartCount} items`}
            >
              🛒
              {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className="nav-mobile" aria-label="Mobile">
            <a href="#shop" onClick={() => setMenuOpen(false)}>Shop</a>
            <a href="#about" onClick={() => setMenuOpen(false)}>About</a>
            <a href="#contact" onClick={() => setMenuOpen(false)}>Contact</a>
          </nav>
        )}
      </header>

      <main>
        <section className="hero" id="shop">
          <div className="container">
            <h1>Step into your next pair</h1>
            <p className="hero-sub">
              Fresh sneakers from the brands you love. Pick your size, add to cart, and we&apos;ll handle the rest.
            </p>
            <a href="#products" className="btn btn-primary hero-cta">Browse sneakers</a>
          </div>
        </section>

        <section className="products-section" id="products">
          <div className="container">
            <div className="section-head">
              <h2>Our collection</h2>
              <p className="muted">{filtered.length} styles available</p>
            </div>

            <div className="chips" role="group" aria-label="Filter by brand">
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={`chip ${activeCategory === cat ? 'chip-active' : ''}`}
                  onClick={() => setActiveCategory(cat)}
                  aria-pressed={activeCategory === cat}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <div className="empty-state">
                <p>No sneakers match that brand right now.</p>
                <button className="btn btn-secondary" onClick={() => setActiveCategory('All')}>
                  Show all sneakers
                </button>
              </div>
            ) : (
              <div className="product-grid">
                {filtered.map((p) => {
                  const chosen = selectedSizes[p.id];
                  const err = sizeErrors[p.id];
                  return (
                    <article className="product-card" key={p.id}>
                      <div
                        className="product-visual"
                        style={{
                          background: `linear-gradient(135deg, ${p.gradient[0]}, ${p.gradient[1]})`,
                        }}
                        aria-hidden="true"
                      >
                        <span className="product-emoji">{p.visual}</span>
                      </div>
                      <div className="product-body">
                        <p className="product-brand">{p.brand}</p>
                        <h3 className="product-name">{p.name}</h3>
                        <p className="product-detail muted">{p.detail}</p>
                        <p className="product-price">{formatMoney(p.price)}</p>

                        <div className="size-block">
                          <span className="size-label">Size</span>
                          <div className="size-options">
                            {p.sizes.map((size) => (
                              <button
                                key={size}
                                className={`size-btn ${chosen === size ? 'size-btn-active' : ''}`}
                                onClick={() => handleSizeSelect(p.id, size)}
                                aria-pressed={chosen === size}
                                aria-label={`Size ${size}`}
                              >
                                {size}
                              </button>
                            ))}
                          </div>
                          {err && (
                            <p className="field-error" role="alert">
                              Please choose a size first.
                            </p>
                          )}
                        </div>

                        <button
                          className="btn btn-primary add-btn"
                          onClick={() => handleAddToCart(p)}
                        >
                          Add to cart
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="about-section" id="about">
          <div className="container about-inner">
            <h2>Why SoleMate</h2>
            <div className="about-grid">
              <div className="about-card">
                <span className="about-icon" aria-hidden="true">🚚</span>
                <h3>Free shipping</h3>
                <p className="muted">On every order over $75, delivered in 2–4 days.</p>
              </div>
              <div className="about-card">
                <span className="about-icon" aria-hidden="true">↩️</span>
                <h3>30-day returns</h3>
                <p className="muted">Not the right fit? Send them back, no questions asked.</p>
              </div>
              <div className="about-card">
                <span className="about-icon" aria-hidden="true">✅</span>
                <h3>Authentic pairs</h3>
                <p className="muted">Every sneaker is sourced directly from the brand.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer" id="contact">
        <div className="container footer-inner">
          <div>
            <p className="footer-brand">SoleMate</p>
            <p className="muted">Sneakers for every stride.</p>
          </div>
          <div className="footer-links">
            <a href="#shop">Shop</a>
            <a href="#about">About</a>
            <a href="#contact">Contact</a>
          </div>
          <p className="muted footer-copy">© 2025 SoleMate. All rights reserved.</p>
        </div>
      </footer>

      {cartOpen && (
        <div className="overlay" onClick={() => setCartOpen(false)}>
          <aside
            className="drawer"
            ref={cartRef}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Shopping cart"
          >
            <div className="drawer-head">
              <h2>Your cart</h2>
              <button
                className="icon-btn"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
              >
                ✕
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="drawer-empty">
                <p className="empty-emoji" aria-hidden="true">🛒</p>
                <p>Your cart is empty.</p>
                <p className="muted">Add a pair of sneakers to get started.</p>
                <button className="btn btn-secondary" onClick={() => setCartOpen(false)}>
                  Continue shopping
                </button>
              </div>
            ) : (
              <>
                <ul className="cart-list">
                  {cart.map((item) => {
                    const p = products.find((pr) => pr.id === item.id);
                    if (!p) return null;
                    const lineTotal = p.price * item.qty;
                    return (
                      <li className="cart-line" key={item.key}>
                        <div
                          className="cart-thumb"
                          style={{
                            background: `linear-gradient(135deg, ${p.gradient[0]}, ${p.gradient[1]})`,
                          }}
                          aria-hidden="true"
                        >
                          {p.visual}
                        </div>
                        <div className="cart-line-info">
                          <p className="cart-line-name">{p.name}</p>
                          <p className="muted cart-line-meta">
                            {p.brand} · Size {item.size}
                          </p>
                          <p className="muted cart-line-meta">{formatMoney(p.price)} each</p>
                          <div className="qty-row">
                            <button
                              className="qty-btn"
                              onClick={() => dispatch({ type: 'decrement', key: item.key })}
                              disabled={item.qty <= 1}
                              aria-label={`Decrease quantity of ${p.name}`}
                            >
                              −
                            </button>
                            <span className="qty-value">{item.qty}</span>
                            <button
                              className="qty-btn"
                              onClick={() => dispatch({ type: 'increment', key: item.key })}
                              aria-label={`Increase quantity of ${p.name}`}
                            >
                              +
                            </button>
                            <button
                              className="remove-btn"
                              onClick={() => dispatch({ type: 'remove', key: item.key })}
                              aria-label={`Remove ${p.name} from cart`}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                        <p className="cart-line-total">{formatMoney(lineTotal)}</p>
                      </li>
                    );
                  })}
                </ul>

                <div className="drawer-foot">
                  <div className="subtotal-row">
                    <span>Subtotal</span>
                    <span className="subtotal-value">{formatMoney(subtotal)}</span>
                  </div>
                  <p className="muted shipping-note">Shipping calculated at checkout.</p>
                  <button className="btn btn-primary checkout-btn" onClick={openCheckout}>
                    Checkout
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {checkoutOpen && (
        <div className="overlay" onClick={() => setCheckoutOpen(false)}>
          <div
            className="dialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Checkout"
          >
            <div className="drawer-head">
              <h2>{orderPlaced ? 'Order confirmed' : 'Checkout'}</h2>
              <button
                className="icon-btn"
                onClick={() => setCheckoutOpen(false)}
                aria-label="Close checkout"
              >
                ✕
              </button>
            </div>

            {orderPlaced ? (
              <div className="success-block">
                <p className="success-emoji" aria-hidden="true">🎉</p>
                <p className="success-title">Thank you for your order!</p>
                <p className="muted">
                  A confirmation has been sent to your email. Your sneakers are on the way.
                </p>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setCheckoutOpen(false);
                    setOrderPlaced(false);
                  }}
                >
                  Keep shopping
                </button>
              </div>
            ) : (
              <form className="checkout-form" onSubmit={handlePlaceOrder} noValidate>
                <div className="summary-box">
                  <p className="summary-title">Order summary</p>
                  <ul className="summary-list">
                    {cart.map((item) => {
                      const p = products.find((pr) => pr.id === item.id);
                      if (!p) return null;
                      return (
                        <li key={item.key}>
                          <span>
                            {p.name} · Size {item.size} × {item.qty}
                          </span>
                          <span>{formatMoney(p.price * item.qty)}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="summary-total">
                    <span>Total</span>
                    <span>{formatMoney(subtotal)}</span>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="checkout-name">Full name</label>
                  <input
                    id="checkout-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    onBlur={() => handleBlur('name')}
                    placeholder="Alex Rivera"
                  />
                  {formErrors.name && (
                    <p className="field-error" role="alert">{formErrors.name}</p>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="checkout-email">Email address</label>
                  <input
                    id="checkout-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    onBlur={() => handleBlur('email')}
                    placeholder="alex@example.com"
                  />
                  {formErrors.email && (
                    <p className="field-error" role="alert">{formErrors.email}</p>
                  )}
                </div>

                <button type="submit" className="btn btn-primary checkout-btn">
                  Place order
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
