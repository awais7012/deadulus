import React, { useState, useReducer, useEffect } from 'react';
import { products } from './data';

const money = (n) => '$' + Number(n ?? 0).toFixed(2);

function cartReducer(state, action) {
  switch (action.type) {
    case 'add': {
      const key = action.id + '-' + action.size;
      const found = state.find((i) => i.key === key);
      if (found) {
        return state.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...state, { key, id: action.id, size: action.size, qty: 1 }];
    }
    case 'inc':
      return state.map((i) => (i.key === action.key ? { ...i, qty: i.qty + 1 } : i));
    case 'dec':
      return state.map((i) =>
        i.key === action.key ? { ...i, qty: Math.max(1, i.qty - 1) } : i
      );
    case 'remove':
      return state.filter((i) => i.key !== action.key);
    case 'clear':
      return [];
    default:
      return state;
  }
}

class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p style={{ padding: 24 }}>
        Something went wrong. We are looking into it, please try again later.
      </p>
    ) : (
      this.props.children
    );
  }
}

function Main() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [selectedSizes, setSelectedSizes] = useState({});
  const [sizeError, setSizeError] = useState({});
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [form, setForm] = useState({ name: '', email: '' });
  const [errors, setErrors] = useState({});
  const [query, setQuery] = useState('');
  const [brand, setBrand] = useState('All');

  const brands = ['All', ...Array.from(new Set(products.map((p) => p.brand)))];

  const filtered = products.filter((p) => {
    const matchesBrand = brand === 'All' || p.brand === brand;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q);
    return matchesBrand && matchesQuery;
  });

  const count = cart.reduce((n, i) => n + i.qty, 0);
  const subtotal = cart.reduce((s, i) => {
    const p = products.find((x) => x.id === i.id);
    return s + Number(p?.price ?? 0) * i.qty;
  }, 0);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setCartOpen(false);
        setCheckoutOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const chooseSize = (id, size) => {
    setSelectedSizes((s) => ({ ...s, [id]: size }));
    setSizeError((e) => ({ ...e, [id]: '' }));
  };

  const addToCart = (p) => {
    const size = selectedSizes[p.id];
    if (!size) {
      setSizeError((e) => ({ ...e, [p.id]: 'Please choose a size first.' }));
      return;
    }
    dispatch({ type: 'add', id: p.id, size });
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Please enter your name.';
    if (!form.email.trim()) next.email = 'Please enter your email.';
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email))
      next.email = 'Please enter a valid email address.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const placeOrder = (e) => {
    e.preventDefault();
    if (!validate()) return;
    setOrderPlaced(true);
    dispatch({ type: 'clear' });
    setForm({ name: '', email: '' });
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
            <span className="brand-mark" aria-hidden="true">👟</span>
            <span className="brand-name">SoleStride</span>
          </div>
          <div className="header-actions">
            <input
              className="search"
              type="search"
              placeholder="Search sneakers…"
              aria-label="Search sneakers"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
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
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container">
            <h1>Step into your next pair</h1>
            <p className="hero-sub">
              Fresh sneakers from the brands you love — pick your size and go.
            </p>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="filters" role="group" aria-label="Filter by brand">
              {brands.map((b) => (
                <button
                  key={b}
                  type="button"
                  className={'chip' + (brand === b ? ' chip-active' : '')}
                  onClick={() => setBrand(b)}
                >
                  {b}
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <div className="empty">
                <p>No sneakers match your search.</p>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setQuery('');
                    setBrand('All');
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="grid">
                {filtered.map((p) => {
                  const chosen = selectedSizes[p.id];
                  return (
                    <article className="card" key={p.id}>
                      <div
                        className="visual"
                        style={{
                          background: `linear-gradient(135deg, ${p.gradient[0]}, ${p.gradient[1]})`,
                        }}
                        aria-hidden="true"
                      >
                        <span className="visual-emoji">{p.emoji}</span>
                      </div>
                      <div className="card-body">
                        <p className="brand-tag">{p.brand}</p>
                        <h3 className="card-title">{p.name}</h3>
                        <p className="card-detail">{p.detail}</p>
                        <p className="price">{money(p.price)}</p>

                        <div className="sizes" role="group" aria-label={`Sizes for ${p.name}`}>
                          {p.sizes.map((s) => (
                            <button
                              key={s}
                              type="button"
                              className={'size' + (chosen === s ? ' size-active' : '')}
                              onClick={() => chooseSize(p.id, s)}
                              aria-pressed={chosen === s}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                        {sizeError[p.id] ? (
                          <p className="field-error" role="alert">
                            {sizeError[p.id]}
                          </p>
                        ) : null}

                        <button
                          type="button"
                          className="btn btn-primary add-btn"
                          onClick={() => addToCart(p)}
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
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <p>© {new Date().getFullYear()} SoleStride — sneakers for every stride.</p>
          <p className="muted">Free returns within 30 days.</p>
        </div>
      </footer>

      {cartOpen && (
        <div className="overlay" onClick={() => setCartOpen(false)}>
          <aside
            className="drawer"
            role="dialog"
            aria-label="Shopping cart"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-head">
              <h2>Your cart</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
              >
                ✕
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="empty drawer-empty">
                <p>Your cart is empty — add a pair to get started.</p>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setCartOpen(false)}
                >
                  Browse sneakers
                </button>
              </div>
            ) : (
              <>
                <ul className="cart-list">
                  {cart.map((line) => {
                    const p = products.find((x) => x.id === line.id);
                    if (!p) return null;
                    const lineTotal = Number(p.price ?? 0) * line.qty;
                    return (
                      <li className="cart-line" key={line.key}>
                        <div
                          className="cart-thumb"
                          style={{
                            background: `linear-gradient(135deg, ${p.gradient[0]}, ${p.gradient[1]})`,
                          }}
                          aria-hidden="true"
                        >
                          {p.emoji}
                        </div>
                        <div className="cart-info">
                          <p className="cart-name">{p.name}</p>
                          <p className="muted small">
                            {p.brand} · Size {line.size}
                          </p>
                          <p className="muted small">{money(p.price)} each</p>
                          <div className="qty-row">
                            <button
                              type="button"
                              className="qty-btn"
                              onClick={() => dispatch({ type: 'dec', key: line.key })}
                              aria-label={`Decrease quantity of ${p.name}`}
                            >
                              −
                            </button>
                            <span className="qty-value">{line.qty}</span>
                            <button
                              type="button"
                              className="qty-btn"
                              onClick={() => dispatch({ type: 'inc', key: line.key })}
                              aria-label={`Increase quantity of ${p.name}`}
                            >
                              +
                            </button>
                            <button
                              type="button"
                              className="remove-btn"
                              onClick={() => dispatch({ type: 'remove', key: line.key })}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                        <p className="line-total">{money(lineTotal)}</p>
                      </li>
                    );
                  })}
                </ul>

                <div className="drawer-foot">
                  <div className="subtotal-row">
                    <span>Subtotal</span>
                    <span className="subtotal">{money(subtotal)}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary checkout-btn"
                    onClick={() => {
                      setCheckoutOpen(true);
                      setOrderPlaced(false);
                    }}
                  >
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
          <div
            className="dialog"
            role="dialog"
            aria-label="Checkout"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-head">
              <h2>Checkout</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={closeCheckout}
                aria-label="Close checkout"
              >
                ✕
              </button>
            </div>

            {orderPlaced ? (
              <div className="success">
                <p className="success-title">Thank you for your order! 🎉</p>
                <p className="muted">
                  A confirmation has been sent to your email. Your sneakers are on the way.
                </p>
                <button type="button" className="btn btn-primary" onClick={closeCheckout}>
                  Continue shopping
                </button>
              </div>
            ) : (
              <form className="form" onSubmit={placeOrder} noValidate>
                <p className="muted small">
                  {count} item{count === 1 ? '' : 's'} · Total {money(subtotal)}
                </p>

                <div className="field">
                  <label htmlFor="name">Full name</label>
                  <input
                    id="name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    onBlur={validate}
                    aria-invalid={!!errors.name}
                  />
                  {errors.name ? (
                    <p className="field-error" role="alert">
                      {errors.name}
                    </p>
                  ) : null}
                </div>

                <div className="field">
                  <label htmlFor="email">Email address</label>
                  <input
                    id="email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    onBlur={validate}
                    aria-invalid={!!errors.email}
                  />
                  {errors.email ? (
                    <p className="field-error" role="alert">
                      {errors.email}
                    </p>
                  ) : null}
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

export default function App() {
  return (
    <ErrorBoundary>
      <Main />
    </ErrorBoundary>
  );
}
