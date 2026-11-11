import { useEffect, useMemo, useReducer, useState } from 'react';
import { products, categories } from './data';

const money = (n) => `$${(Number(n) || 0).toFixed(2)}`;

function cartReducer(state, action) {
  switch (action.type) {
    case 'add': {
      const existing = state.find(
        (i) => i.id === action.id && i.size === action.size
      );
      if (existing) {
        return state.map((i) =>
          i.id === action.id && i.size === action.size
            ? { ...i, qty: i.qty + 1 }
            : i
        );
      }
      return [...state, { id: action.id, size: action.size, qty: 1 }];
    }
    case 'inc':
      return state.map((i) =>
        i.id === action.id && i.size === action.size
          ? { ...i, qty: i.qty + 1 }
          : i
      );
    case 'dec':
      return state.map((i) =>
        i.id === action.id && i.size === action.size
          ? { ...i, qty: Math.max(1, i.qty - 1) }
          : i
      );
    case 'remove':
      return state.filter(
        (i) => !(i.id === action.id && i.size === action.size)
      );
    case 'clear':
      return [];
    default:
      return state;
  }
}

function ProductCard({ product, onAdd }) {
  const [selectedSize, setSelectedSize] = useState(null);
  const [error, setError] = useState('');

  const handleAdd = () => {
    if (selectedSize == null) {
      setError('Please choose a size first.');
      return;
    }
    setError('');
    onAdd(product.id, selectedSize);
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
        <span className="card-brand">{product.brand}</span>
        <span>{product.emoji}</span>
      </div>
      <div className="card-body">
        <h3 className="card-name">{product.name}</h3>
        <p className="card-detail">{product.detail}</p>
        <div className="card-price num">{money(product.price)}</div>

        <div>
          <div className="sizes-label" id={`sizes-${product.id}`}>
            Select size
          </div>
          <div
            className="sizes"
            role="group"
            aria-labelledby={`sizes-${product.id}`}
          >
            {product.sizes.map((size) => (
              <button
                key={size}
                type="button"
                className={`size-btn${selectedSize === size ? ' selected' : ''}`}
                aria-pressed={selectedSize === size}
                onClick={() => {
                  setSelectedSize(size);
                  setError('');
                }}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <div className="card-actions">
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={handleAdd}
          >
            Add to cart
          </button>
          {error && (
            <p className="hint" role="alert" style={{ color: 'var(--danger)' }}>
              {error}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

function CartDrawer({ open, onClose, cart, dispatch, onCheckout }) {
  const [checkoutMode, setCheckoutMode] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    if (!open) {
      setCheckoutMode(false);
      setPlaced(false);
      setErrors({});
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const lines = useMemo(
    () =>
      cart
        .map((item) => {
          const product = products.find((p) => p.id === item.id);
          if (!product) return null;
          return { ...item, product, lineTotal: product.price * item.qty };
        })
        .filter(Boolean),
    [cart]
  );

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const count = cart.reduce((sum, i) => sum + i.qty, 0);

  const validate = () => {
    const next = {};
    if (!name.trim()) next.name = 'Please enter your name.';
    if (!email.trim()) {
      next.email = 'Please enter your email.';
    } else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    return next;
  };

  const handlePlaceOrder = (e) => {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setPlaced(true);
    dispatch({ type: 'clear' });
    setName('');
    setEmail('');
  };

  if (!open) return null;

  return (
    <>
      <div className="overlay" onClick={onClose} aria-hidden="true" />
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
      >
        <div className="drawer-head">
          <h2>Your cart {count > 0 && <span className="num">({count})</span>}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close cart"
          >
            ✕
          </button>
        </div>

        <div className="drawer-body">
          {placed ? (
            <div className="success">
              <span className="success-emoji" aria-hidden="true">🎉</span>
              <h3>Thank you for your order!</h3>
              <p style={{ color: 'var(--muted)' }}>
                Your sneakers are on their way. A confirmation has been sent to
                your inbox.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={onClose}
              >
                Continue shopping
              </button>
            </div>
          ) : lines.length === 0 ? (
            <div className="empty">
              <span className="empty-emoji" aria-hidden="true">🛒</span>
              <p>Your cart is empty. Pick a size and add a pair to get started.</p>
              <button type="button" className="btn btn-outline" onClick={onClose}>
                Browse sneakers
              </button>
            </div>
          ) : (
            lines.map((line) => (
              <div className="cart-line" key={`${line.id}-${line.size}`}>
                <div
                  className="line-visual"
                  style={{
                    background: `linear-gradient(135deg, ${line.product.gradient[0]}, ${line.product.gradient[1]})`,
                  }}
                  aria-hidden="true"
                >
                  {line.product.emoji}
                </div>
                <div className="line-main">
                  <div className="line-name">{line.product.name}</div>
                  <div className="line-meta">
                    Size {line.size} · {money(line.product.price)} each
                  </div>
                  <div className="line-controls">
                    <div className="qty">
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({ type: 'dec', id: line.id, size: line.size })
                        }
                        disabled={line.qty <= 1}
                        aria-label={`Decrease quantity of ${line.product.name} size ${line.size}`}
                      >
                        −
                      </button>
                      <span className="num" aria-live="polite">
                        {line.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({ type: 'inc', id: line.id, size: line.size })
                        }
                        aria-label={`Increase quantity of ${line.product.name} size ${line.size}`}
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="remove-btn"
                      onClick={() =>
                        dispatch({ type: 'remove', id: line.id, size: line.size })
                      }
                    >
                      Remove
                    </button>
                    <span className="line-total num">{money(line.lineTotal)}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {!placed && lines.length > 0 && (
          <div className="drawer-foot">
            {checkoutMode ? (
              <form onSubmit={handlePlaceOrder} noValidate>
                <div className="field">
                  <label htmlFor="checkout-name">Full name</label>
                  <input
                    id="checkout-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onBlur={() => setErrors((prev) => ({ ...prev, ...validate() }))}
                    className={errors.name ? 'invalid' : ''}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? 'name-error' : undefined}
                    placeholder="Alex Morgan"
                  />
                  {errors.name && (
                    <span className="error" id="name-error" role="alert">
                      {errors.name}
                    </span>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="checkout-email">Email address</label>
                  <input
                    id="checkout-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => setErrors((prev) => ({ ...prev, ...validate() }))}
                    className={errors.email ? 'invalid' : ''}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'email-error' : undefined}
                    placeholder="alex@example.com"
                  />
                  {errors.email && (
                    <span className="error" id="email-error" role="alert">
                      {errors.email}
                    </span>
                  )}
                </div>
                <div className="subtotal">
                  <span className="label">Total</span>
                  <span className="num">{money(subtotal)}</span>
                </div>
                <button type="submit" className="btn btn-primary btn-block">
                  Place order
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-block"
                  style={{ marginTop: 8 }}
                  onClick={() => setCheckoutMode(false)}
                >
                  Back to cart
                </button>
              </form>
            ) : (
              <>
                <div className="subtotal">
                  <span className="label">Subtotal</span>
                  <span className="num">{money(subtotal)}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={() => setCheckoutMode(true)}
                >
                  Checkout
                </button>
              </>
            )}
          </div>
        )}
      </aside>
    </>
  );
}

export default function App() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [cartOpen, setCartOpen] = useState(false);
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCategory = category === 'All' || p.category === category;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [category, query]);

  const handleAdd = (id, size) => {
    dispatch({ type: 'add', id, size });
    setCartOpen(true);
  };

  return (
    <>
      <header className="header">
        <div className="container header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">👟</span>
            <span>Sole Society</span>
          </div>
          <div className="header-spacer" />
          <div className="search">
            <label htmlFor="search" className="sr-only">
              Search sneakers
            </label>
            <input
              id="search"
              type="search"
              placeholder="Search by name or brand…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="cart-btn"
            onClick={() => setCartOpen(true)}
            aria-label={`Open cart, ${cartCount} items`}
          >
            <span aria-hidden="true">🛒</span>
            <span className="cart-badge num">{cartCount}</span>
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container">
            <h1>
              Find your <span className="accent">perfect pair</span>
            </h1>
            <p>
              Curated sneakers for running, trails and everyday wear. Choose a
              size and add to cart.
            </p>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="filters" role="group" aria-label="Filter by category">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`chip${category === cat ? ' active' : ''}`}
                  aria-pressed={category === cat}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="search" style={{ display: 'block', maxWidth: '100%', marginTop: 8 }}>
              <label htmlFor="search-mobile" className="sr-only">
                Search sneakers
              </label>
              <input
                id="search-mobile"
                type="search"
                placeholder="Search by name or brand…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            {filtered.length === 0 ? (
              <div className="empty">
                <span className="empty-emoji" aria-hidden="true">🔍</span>
                <p>No sneakers match your search. Try a different term or category.</p>
                <button
                  type="button"
                  className="btn btn-outline"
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
                {filtered.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAdd={handleAdd}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <div>
            <div className="brand" style={{ marginBottom: 4 }}>
              <span className="brand-mark" aria-hidden="true">👟</span>
              <span>Sole Society</span>
            </div>
            <p>Comfort and performance, one step at a time.</p>
          </div>
          <nav className="footer-links" aria-label="Footer">
            <a href="#top">Shipping</a>
            <a href="#top">Returns</a>
            <a href="#top">Size guide</a>
            <a href="#top">Contact</a>
          </nav>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        dispatch={dispatch}
        onCheckout={() => {}}
      />
    </>
  );
}
