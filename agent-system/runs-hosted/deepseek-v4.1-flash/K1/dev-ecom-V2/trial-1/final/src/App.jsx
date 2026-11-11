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
    if (this.state.failed) {
      return (
        <p style={{ padding: 24 }}>
          Something went wrong. We are looking into it, please try again later.
        </p>
      );
    }
    return this.props.children;
  }
}

function ProductCard({ product, onAdd }) {
  const [size, setSize] = useState(null);
  const [error, setError] = useState('');

  const handleAdd = () => {
    if (size == null) {
      setError('Please choose a size first.');
      return;
    }
    setError('');
    onAdd(product.id, size);
    setSize(null);
  };

  return (
    <article className="card">
      <div
        className="card-visual"
        style={{
          background: `linear-gradient(135deg, ${product.gradient[0]}, ${product.gradient[1]})`,
        }}
        aria-hidden="true"
      >
        <span className="card-emoji">{product.emoji}</span>
      </div>
      <div className="card-body">
        <p className="card-brand">{product.brand}</p>
        <h3 className="card-name">{product.name}</h3>
        <p className="card-detail">{product.detail}</p>
        <p className="card-price">{money(product.price)}</p>

        <div className="sizes" role="group" aria-label={`Sizes for ${product.name}`}>
          {(product.sizes ?? []).map((s) => (
            <button
              key={s}
              type="button"
              className={'size-btn' + (size === s ? ' size-btn-active' : '')}
              aria-pressed={size === s}
              onClick={() => {
                setSize(s);
                setError('');
              }}
            >
              {s}
            </button>
          ))}
        </div>

        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}

        <button type="button" className="btn btn-primary btn-block" onClick={handleAdd}>
          Add to cart
        </button>
      </div>
    </article>
  );
}

function CartDrawer({ open, onClose, items, dispatch, onCheckout }) {
  const lines = items.map((i) => {
    const p = products.find((x) => x.id === i.id);
    return {
      ...i,
      name: p?.name ?? 'Unknown item',
      brand: p?.brand ?? '',
      price: Number(p?.price ?? 0),
      emoji: p?.emoji ?? '👟',
      gradient: p?.gradient ?? ['#64748B', '#0F172A'],
    };
  });

  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const count = lines.reduce((n, l) => n + l.qty, 0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <>
      <div
        className={'overlay' + (open ? ' overlay-open' : '')}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={'drawer' + (open ? ' drawer-open' : '')}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
      >
        <header className="drawer-head">
          <h2 className="drawer-title">Your cart {count > 0 ? `(${count})` : ''}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close cart"
            onClick={onClose}
          >
            ✕
          </button>
        </header>

        <div className="drawer-body">
          {lines.length === 0 ? (
            <div className="empty">
              <p className="empty-emoji" aria-hidden="true">
                🛒
              </p>
              <p>Your cart is empty. Pick a size and add a pair to get started.</p>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Browse sneakers
              </button>
            </div>
          ) : (
            <ul className="cart-list">
              {lines.map((l) => (
                <li key={l.key} className="cart-line">
                  <div
                    className="cart-thumb"
                    style={{
                      background: `linear-gradient(135deg, ${l.gradient[0]}, ${l.gradient[1]})`,
                    }}
                    aria-hidden="true"
                  >
                    {l.emoji}
                  </div>
                  <div className="cart-info">
                    <p className="cart-name">{l.name}</p>
                    <p className="cart-meta">
                      {l.brand} · Size {l.size}
                    </p>
                    <p className="cart-unit">{money(l.price)} each</p>
                    <div className="cart-controls">
                      <div className="qty">
                        <button
                          type="button"
                          className="qty-btn"
                          aria-label={`Decrease quantity of ${l.name}`}
                          onClick={() => dispatch({ type: 'dec', key: l.key })}
                          disabled={l.qty <= 1}
                        >
                          −
                        </button>
                        <span className="qty-val">{l.qty}</span>
                        <button
                          type="button"
                          className="qty-btn"
                          aria-label={`Increase quantity of ${l.name}`}
                          onClick={() => dispatch({ type: 'inc', key: l.key })}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="link-danger"
                        onClick={() => dispatch({ type: 'remove', key: l.key })}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <p className="cart-total">{money(l.price * l.qty)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <footer className="drawer-foot">
            <div className="subtotal">
              <span>Subtotal</span>
              <span className="subtotal-val">{money(subtotal)}</span>
            </div>
            <p className="foot-note">Shipping and taxes calculated at checkout.</p>
            <button type="button" className="btn btn-primary btn-block" onClick={onCheckout}>
              Checkout
            </button>
          </footer>
        )}
      </aside>
    </>
  );
}

function CheckoutDialog({ open, onClose, items, onPlaced }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(false);

  const subtotal = items.reduce((s, l) => s + l.price * l.qty, 0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      setDone(false);
      setErrors({});
    }
  }, [open]);

  const validate = () => {
    const e = {};
    if (!name.trim()) e.name = 'Please enter your name.';
    if (!email.trim()) e.email = 'Please enter your email.';
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()))
      e.email = 'Please enter a valid email address.';
    return e;
  };

  const submit = (ev) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setDone(true);
    setName('');
    setEmail('');
    onPlaced();
  };

  if (!open) return null;

  return (
    <>
      <div className="overlay overlay-open" onClick={onClose} aria-hidden="true" />
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Checkout">
        <header className="drawer-head">
          <h2 className="drawer-title">Checkout</h2>
          <button type="button" className="icon-btn" aria-label="Close checkout" onClick={onClose}>
            ✕
          </button>
        </header>

        {done ? (
          <div className="dialog-body">
            <p className="success-emoji" aria-hidden="true">
              🎉
            </p>
            <h3 className="success-title">Thank you for your order!</h3>
            <p className="success-text">
              We have received your order and will send a confirmation shortly.
            </p>
            <button type="button" className="btn btn-primary btn-block" onClick={onClose}>
              Continue shopping
            </button>
          </div>
        ) : (
          <form className="dialog-body" onSubmit={submit} noValidate>
            <p className="order-summary">
              {items.reduce((n, l) => n + l.qty, 0)} item(s) · Total {money(subtotal)}
            </p>

            <div className="field">
              <label htmlFor="co-name">
                Full name <span className="req">*</span>
              </label>
              <input
                id="co-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => setErrors((p) => ({ ...p, ...validate() }))}
                aria-invalid={!!errors.name}
              />
              {errors.name && (
                <p className="field-error" role="alert">
                  {errors.name}
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor="co-email">
                Email <span className="req">*</span>
              </label>
              <input
                id="co-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setErrors((p) => ({ ...p, ...validate() }))}
                aria-invalid={!!errors.email}
              />
              {errors.email && (
                <p className="field-error" role="alert">
                  {errors.email}
                </p>
              )}
            </div>

            <button type="submit" className="btn btn-primary btn-block">
              Place order
            </button>
          </form>
        )}
      </div>
    </>
  );
}

function Main() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [menuOpen, setMenuOpen] = useState(false);

  const brands = ['All', ...Array.from(new Set(products.map((p) => p.brand)))];

  const filtered = products.filter((p) => {
    const matchesBrand = category === 'All' || p.brand === category;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      q === '' ||
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q);
    return matchesBrand && matchesQuery;
  });

  const count = cart.reduce((n, i) => n + i.qty, 0);

  const handleAdd = (id, size) => {
    dispatch({ type: 'add', id, size });
    setCartOpen(true);
  };

  const handleCheckout = () => {
    setCartOpen(false);
    setCheckoutOpen(true);
  };

  const handlePlaced = () => {
    dispatch({ type: 'clear' });
  };

  return (
    <div className="app">
      <header className="site-header">
        <div className="container header-inner">
          <a className="brand" href="#top" onClick={(e) => e.preventDefault()}>
            <span className="brand-mark" aria-hidden="true">
              👟
            </span>
            <span className="brand-name">SoleStride</span>
          </a>

          <nav className={'nav' + (menuOpen ? ' nav-open' : '')} aria-label="Main">
            <a href="#shop" onClick={() => setMenuOpen(false)}>
              Shop
            </a>
            <a href="#shop" onClick={() => setMenuOpen(false)}>
              New arrivals
            </a>
            <a href="#shop" onClick={() => setMenuOpen(false)}>
              Sale
            </a>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="btn btn-primary cart-btn"
              onClick={() => setCartOpen(true)}
              aria-label={`Open cart, ${count} item${count === 1 ? '' : 's'}`}
            >
              Cart
              <span className="badge">{count}</span>
            </button>
            <button
              type="button"
              className="icon-btn menu-btn"
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              ☰
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="container hero-inner">
            <p className="hero-eyebrow">New season · Free returns</p>
            <h1 className="hero-title">Find your perfect pair of sneakers</h1>
            <p className="hero-sub">
              Hand-picked styles from Stride, Baseline, Summit and Apex. Choose your size and
              we will take care of the rest.
            </p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#shop">
                Shop the collection
              </a>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setCartOpen(true)}
              >
                View cart ({count})
              </button>
            </div>
          </div>
        </section>

        <section className="shop container" id="shop">
          <div className="shop-head">
            <div>
              <h2 className="section-title">All sneakers</h2>
              <p className="section-sub">
                {filtered.length} product{filtered.length === 1 ? '' : 's'} available
              </p>
            </div>
            <div className="shop-controls">
              <div className="field field-inline">
                <label htmlFor="search" className="sr-only">
                  Search sneakers
                </label>
                <input
                  id="search"
                  type="search"
                  placeholder="Search by name or brand"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="chips" role="group" aria-label="Filter by brand">
            {brands.map((b) => (
              <button
                key={b}
                type="button"
                className={'chip' + (category === b ? ' chip-active' : '')}
                aria-pressed={category === b}
                onClick={() => setCategory(b)}
              >
                {b}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="empty empty-block">
              <p className="empty-emoji" aria-hidden="true">
                🔍
              </p>
              <p>No sneakers match your search. Try a different name or brand.</p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setQuery('');
                  setCategory('All');
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid">
              {filtered.map((p) => (
                <ProductCard key={p.id} product={p} onAdd={handleAdd} />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <p className="footer-brand">SoleStride</p>
            <p className="footer-text">
              Sneakers for every stride. Free shipping on orders over $100.
            </p>
          </div>
          <div>
            <p className="footer-heading">Help</p>
            <ul className="footer-list">
              <li>Shipping &amp; returns</li>
              <li>Size guide</li>
              <li>Contact us</li>
            </ul>
          </div>
          <div>
            <p className="footer-heading">Company</p>
            <ul className="footer-list">
              <li>About</li>
              <li>Stores</li>
              <li>Careers</li>
            </ul>
          </div>
        </div>
        <div className="container footer-bottom">
          <p>© {new Date().getFullYear()} SoleStride. All rights reserved.</p>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        dispatch={dispatch}
        onCheckout={handleCheckout}
      />

      <CheckoutDialog
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        items={cart.map((i) => {
          const p = products.find((x) => x.id === i.id);
          return { ...i, price: Number(p?.price ?? 0) };
        })}
        onPlaced={handlePlaced}
      />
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
