import React, { useState, useReducer, useEffect } from 'react';
import { products } from './data';

const money = (n) => '$' + Number(n ?? 0).toFixed(2);

function cartReducer(state, action) {
  switch (action.type) {
    case 'add':
      return state.some((i) => i.id === action.id)
        ? state.map((i) => (i.id === action.id ? { ...i, qty: i.qty + 1 } : i))
        : [...state, { id: action.id, qty: 1 }];
    case 'inc':
      return state.map((i) => (i.id === action.id ? { ...i, qty: i.qty + 1 } : i));
    case 'dec':
      return state.map((i) => (i.id === action.id ? { ...i, qty: Math.max(1, i.qty - 1) } : i));
    case 'remove':
      return state.filter((i) => i.id !== action.id);
    case 'clear':
      return [];
    default:
      return state;
  }
}

class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <p>Something went wrong. We are looking into it, please try again later.</p>
      : this.props.children;
  }
}

function Main() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [filter, setFilter] = useState('all');
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [form, setForm] = useState({ name: '', email: '' });
  const [errors, setErrors] = useState({});
  const [menuOpen, setMenuOpen] = useState(false);

  const filtered = filter === 'all' ? products : products.filter((p) => p.roast === filter);
  const count = cart.reduce((n, i) => n + i.qty, 0);
  const total = cart.reduce((s, i) => {
    const p = products.find((x) => x.id === i.id);
    return s + Number(p?.price ?? 0) * i.qty;
  }, 0);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { setCartOpen(false); setCheckoutOpen(false); setMenuOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const addToCart = (id) => dispatch({ type: 'add', id });

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Please enter your name.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) e.email = 'Please enter a valid email.';
    return e;
  };

  const submitOrder = (ev) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length === 0) {
      setOrderPlaced(true);
      dispatch({ type: 'clear' });
      setForm({ name: '', email: '' });
    }
  };

  const roasts = ['all', 'light', 'medium', 'dark'];

  return (
    <div className="app">
      <header className="header">
        <div className="container header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">☕</span>
            <span className="brand-name">Roast &amp; Co.</span>
          </div>
          <nav className={`nav ${menuOpen ? 'open' : ''}`}>
            <a href="#shop" onClick={() => setMenuOpen(false)}>Shop</a>
            <a href="#about" onClick={() => setMenuOpen(false)}>About</a>
            <a href="#contact" onClick={() => setMenuOpen(false)}>Contact</a>
          </nav>
          <div className="header-actions">
            <button className="menu-btn" type="button" aria-label="Toggle menu" onClick={() => setMenuOpen((v) => !v)}>
              ☰
            </button>
            <button className="cart-btn" type="button" onClick={() => setCartOpen(true)} aria-label={`Open cart, ${count} items`}>
              Cart
              <span className="badge">{count}</span>
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container">
            <h1>Freshly roasted coffee, delivered to your door.</h1>
            <p className="hero-sub">Small-batch beans from the world's best farms. Choose your roast, we do the rest.</p>
            <a className="btn btn-primary" href="#shop">Shop the beans</a>
          </div>
        </section>

        <section id="shop" className="section">
          <div className="container">
            <div className="section-head">
              <h2>Our beans</h2>
              <p className="muted">Filter by roast level to find your perfect cup.</p>
            </div>

            <div className="chips" role="group" aria-label="Filter by roast level">
              {roasts.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`chip ${filter === r ? 'active' : ''}`}
                  onClick={() => setFilter(r)}
                  aria-pressed={filter === r}
                >
                  {r === 'all' ? 'All roasts' : r.charAt(0).toUpperCase() + r.slice(1)}
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <p className="empty">No beans match that roast yet. Try another filter.</p>
            ) : (
              <div className="grid">
                {filtered.map((p) => (
                  <article className="card" key={p.id}>
                    <div className="card-visual" style={{ background: `linear-gradient(135deg, ${p.from}, ${p.to})` }}>
                      <span className="card-emoji" aria-hidden="true">{p.emoji}</span>
                    </div>
                    <div className="card-body">
                      <span className={`roast-tag roast-${p.roast}`}>{p.roast}</span>
                      <h3>{p.name}</h3>
                      <p className="muted card-detail">{p.detail}</p>
                      <p className="muted card-weight">{p.weight}</p>
                      <div className="card-foot">
                        <span className="price">{money(p.price)}</span>
                        <button className="btn btn-primary btn-sm" type="button" onClick={() => addToCart(p.id)}>
                          Add to cart
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <section id="about" className="section section-alt">
          <div className="container about">
            <h2>Roasted in small batches</h2>
            <p className="muted">
              We source directly from farmers and roast every week in our Brooklyn roastery.
              Every bag is stamped with its roast date so you always know how fresh your coffee is.
            </p>
          </div>
        </section>
      </main>

      <footer id="contact" className="footer">
        <div className="container footer-inner">
          <div>
            <p className="footer-brand">Roast &amp; Co.</p>
            <p className="muted">42 Bean Street, Brooklyn, NY</p>
          </div>
          <div>
            <p className="muted">hello@roastandco.example</p>
            <p className="muted">Mon–Fri, 8am–6pm</p>
          </div>
        </div>
      </footer>

      {cartOpen && (
        <div className="overlay" onClick={() => setCartOpen(false)}>
          <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Shopping cart">
            <div className="drawer-head">
              <h2>Your cart</h2>
              <button className="icon-btn" type="button" aria-label="Close cart" onClick={() => setCartOpen(false)}>✕</button>
            </div>

            {cart.length === 0 ? (
              <div className="drawer-empty">
                <p className="empty-emoji" aria-hidden="true">🛒</p>
                <p>Your cart is empty. Add some beans to get started.</p>
                <button className="btn btn-primary" type="button" onClick={() => setCartOpen(false)}>Browse beans</button>
              </div>
            ) : (
              <>
                <ul className="cart-list">
                  {cart.map((item) => {
                    const p = products.find((x) => x.id === item.id);
                    if (!p) return null;
                    const lineTotal = Number(p.price ?? 0) * item.qty;
                    return (
                      <li className="cart-line" key={item.id}>
                        <div className="cart-line-visual" style={{ background: `linear-gradient(135deg, ${p.from}, ${p.to})` }} aria-hidden="true">
                          {p.emoji}
                        </div>
                        <div className="cart-line-info">
                          <p className="cart-line-name">{p.name}</p>
                          <p className="muted small">{money(p.price)} each</p>
                          <div className="qty">
                            <button type="button" aria-label={`Decrease quantity of ${p.name}`} onClick={() => dispatch({ type: 'dec', id: p.id })}>−</button>
                            <span className="qty-val">{item.qty}</span>
                            <button type="button" aria-label={`Increase quantity of ${p.name}`} onClick={() => dispatch({ type: 'inc', id: p.id })}>+</button>
                          </div>
                        </div>
                        <div className="cart-line-right">
                          <span className="price">{money(lineTotal)}</span>
                          <button className="remove-btn" type="button" onClick={() => dispatch({ type: 'remove', id: p.id })}>Remove</button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <div className="drawer-foot">
                  <div className="subtotal">
                    <span>Subtotal</span>
                    <span className="price">{money(total)}</span>
                  </div>
                  <button className="btn btn-primary btn-block" type="button" onClick={() => { setCartOpen(false); setCheckoutOpen(true); setOrderPlaced(false); }}>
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
          <div className="dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Checkout">
            <div className="drawer-head">
              <h2>Checkout</h2>
              <button className="icon-btn" type="button" aria-label="Close checkout" onClick={() => setCheckoutOpen(false)}>✕</button>
            </div>

            {orderPlaced ? (
              <div className="success">
                <p className="success-emoji" aria-hidden="true">🎉</p>
                <h3>Thank you for your order!</h3>
                <p className="muted">We've received your order and will send a confirmation email shortly.</p>
                <button className="btn btn-primary" type="button" onClick={() => setCheckoutOpen(false)}>Continue shopping</button>
              </div>
            ) : (
              <form className="form" onSubmit={submitOrder} noValidate>
                <div className="summary">
                  <div className="subtotal">
                    <span>Order total</span>
                    <span className="price">{money(total)}</span>
                  </div>
                  <p className="muted small">{count} item{count === 1 ? '' : 's'}</p>
                </div>

                <div className="field">
                  <label htmlFor="name">Full name <span className="req">*</span></label>
                  <input
                    id="name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    onBlur={() => setErrors((prev) => ({ ...prev, ...validate() }))}
                    aria-invalid={!!errors.name}
                  />
                  {errors.name && <p className="error" role="alert">{errors.name}</p>}
                </div>

                <div className="field">
                  <label htmlFor="email">Email <span className="req">*</span></label>
                  <input
                    id="email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    onBlur={() => setErrors((prev) => ({ ...prev, ...validate() }))}
                    aria-invalid={!!errors.email}
                  />
                  {errors.email && <p className="error" role="alert">{errors.email}</p>}
                </div>

                <button className="btn btn-primary btn-block" type="submit" disabled={cart.length === 0}>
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

export default function App() {
  return (
    <ErrorBoundary>
      <Main />
    </ErrorBoundary>
  );
}
