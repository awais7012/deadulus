import React, { useReducer, useState, useEffect } from 'react';
import { products, roastLevels } from './data';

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
  const [roast, setRoast] = useState('all');
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [form, setForm] = useState({ name: '', email: '' });
  const [errors, setErrors] = useState({});

  const visible = roast === 'all' ? products : products.filter((p) => p.roast === roast);
  const count = cart.reduce((n, i) => n + i.qty, 0);
  const subtotal = cart.reduce((s, i) => {
    const p = products.find((x) => x.id === i.id);
    return s + Number(p?.price ?? 0) * i.qty;
  }, 0);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { setCartOpen(false); setCheckoutOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Please enter your name.';
    if (!form.email.trim()) next.email = 'Please enter your email.';
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) next.email = 'Please enter a valid email.';
    return next;
  };

  const submitOrder = (e) => {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length === 0) {
      setOrderPlaced(true);
      dispatch({ type: 'clear' });
      setForm({ name: '', email: '' });
    }
  };

  const closeCheckout = () => {
    setCheckoutOpen(false);
    setOrderPlaced(false);
    setErrors({});
  };

  return (
    <div className="app">
      <header className="header">
        <div className="container header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">☕</span>
            <span className="brand-name">Ember &amp; Bean</span>
          </div>
          <button
            type="button"
            className="btn btn-primary cart-btn"
            onClick={() => setCartOpen(true)}
            aria-label={`Open cart, ${count} items`}
          >
            Cart
            <span className="badge">{count}</span>
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container">
            <h1>Freshly roasted coffee, delivered to your door</h1>
            <p className="hero-sub">Small-batch beans from the world's best growing regions, roasted the week they ship.</p>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="section-head">
              <h2>Our coffee</h2>
              <p className="muted">Filter by roast level to find your perfect cup.</p>
            </div>

            <div className="chips" role="group" aria-label="Filter by roast level">
              {roastLevels.map((level) => (
                <button
                  key={level}
                  type="button"
                  className={'chip' + (roast === level ? ' chip-active' : '')}
                  onClick={() => setRoast(level)}
                  aria-pressed={roast === level}
                >
                  {level === 'all' ? 'All roasts' : level.charAt(0).toUpperCase() + level.slice(1)}
                </button>
              ))}
            </div>

            {visible.length === 0 ? (
              <p className="empty">No coffees match this roast level yet.</p>
            ) : (
              <div className="grid">
                {visible.map((p) => (
                  <article className="card" key={p.id}>
                    <div
                      className="card-visual"
                      style={{ background: `linear-gradient(135deg, ${p.gradient[0]}, ${p.gradient[1]})` }}
                      aria-hidden="true"
                    >
                      <span className="card-emoji">{p.emoji}</span>
                    </div>
                    <div className="card-body">
                      <span className={'roast-tag roast-' + p.roast}>{p.roast}</span>
                      <h3 className="card-title">{p.name}</h3>
                      <p className="card-detail muted">{p.detail}</p>
                      <p className="card-weight muted">{p.weight}</p>
                      <div className="card-foot">
                        <span className="price">{money(p.price)}</span>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => dispatch({ type: 'add', id: p.id })}
                        >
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
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <p className="muted">© {new Date().getFullYear()} Ember &amp; Bean Coffee Roasters</p>
          <p className="muted">Roasted in small batches · Shipped fresh</p>
        </div>
      </footer>

      {cartOpen && (
        <div className="overlay" onClick={() => setCartOpen(false)}>
          <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Shopping cart">
            <div className="drawer-head">
              <h2>Your cart</h2>
              <button type="button" className="icon-btn" onClick={() => setCartOpen(false)} aria-label="Close cart">✕</button>
            </div>

            {cart.length === 0 ? (
              <div className="drawer-empty">
                <p className="empty-emoji" aria-hidden="true">🛒</p>
                <p>Your cart is empty. Add a bag of coffee to get started.</p>
                <button type="button" className="btn btn-secondary" onClick={() => setCartOpen(false)}>Browse coffee</button>
              </div>
            ) : (
              <>
                <ul className="cart-list">
                  {cart.map((line) => {
                    const p = products.find((x) => x.id === line.id);
                    if (!p) return null;
                    return (
                      <li className="cart-line" key={line.id}>
                        <div
                          className="cart-thumb"
                          style={{ background: `linear-gradient(135deg, ${p.gradient[0]}, ${p.gradient[1]})` }}
                          aria-hidden="true"
                        >
                          {p.emoji}
                        </div>
                        <div className="cart-info">
                          <p className="cart-name">{p.name}</p>
                          <p className="muted small">{money(p.price)} each</p>
                          <div className="qty">
                            <button type="button" className="qty-btn" onClick={() => dispatch({ type: 'dec', id: line.id })} aria-label={`Decrease quantity of ${p.name}`}>−</button>
                            <span className="qty-val">{line.qty}</span>
                            <button type="button" className="qty-btn" onClick={() => dispatch({ type: 'inc', id: line.id })} aria-label={`Increase quantity of ${p.name}`}>+</button>
                          </div>
                        </div>
                        <div className="cart-right">
                          <span className="price">{money(p.price * line.qty)}</span>
                          <button type="button" className="remove-btn" onClick={() => dispatch({ type: 'remove', id: line.id })}>Remove</button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <div className="drawer-foot">
                  <div className="subtotal">
                    <span>Subtotal</span>
                    <span className="price">{money(subtotal)}</span>
                  </div>
                  <button type="button" className="btn btn-primary btn-block" onClick={() => { setCartOpen(false); setCheckoutOpen(true); }}>
                    Checkout
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {checkoutOpen && (
        <div className="overlay" onClick={closeCheckout}>
          <div className="dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Checkout">
            <div className="drawer-head">
              <h2>Checkout</h2>
              <button type="button" className="icon-btn" onClick={closeCheckout} aria-label="Close checkout">✕</button>
            </div>

            {orderPlaced ? (
              <div className="success">
                <p className="empty-emoji" aria-hidden="true">🎉</p>
                <h3>Thank you for your order!</h3>
                <p className="muted">We've received your order and will send a confirmation email shortly.</p>
                <button type="button" className="btn btn-primary btn-block" onClick={closeCheckout}>Continue shopping</button>
              </div>
            ) : (
              <form className="form" onSubmit={submitOrder} noValidate>
                <p className="muted">Order total: <strong className="price">{money(subtotal)}</strong></p>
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
                <button type="submit" className="btn btn-primary btn-block">Place order</button>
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
