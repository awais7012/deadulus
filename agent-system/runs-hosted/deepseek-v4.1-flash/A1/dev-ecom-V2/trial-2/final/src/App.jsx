import { useReducer, useState, useEffect, useMemo } from 'react';
import { products } from './data';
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

function formatMoney(n) {
  return `$${(Number(n) || 0).toFixed(2)}`;
}

function App() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [selectedSizes, setSelectedSizes] = useState({});
  const [sizeErrors, setSizeErrors] = useState({});
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  const brands = useMemo(() => {
    const set = new Set(products.map((p) => p.brand));
    return ['All', ...Array.from(set)];
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = category === 'All' || p.brand === category;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [search, category]);

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = cart.reduce((sum, i) => {
    const product = products.find((p) => p.id === i.id);
    return sum + (product ? product.price * i.qty : 0);
  }, 0);

  const handleSizeSelect = (productId, size) => {
    setSelectedSizes((prev) => ({ ...prev, [productId]: size }));
    setSizeErrors((prev) => ({ ...prev, [productId]: false }));
  };

  const handleAddToCart = (product) => {
    const size = selectedSizes[product.id];
    if (!size) {
      setSizeErrors((prev) => ({ ...prev, [product.id]: true }));
      return;
    }
    dispatch({ type: 'add', id: product.id, size });
    setSelectedSizes((prev) => ({ ...prev, [product.id]: undefined }));
  };

  const openCart = () => {
    setCartOpen(true);
    setOrderPlaced(false);
  };

  const closeCart = () => {
    setCartOpen(false);
    setCheckoutOpen(false);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (checkoutOpen) setCheckoutOpen(false);
        else if (cartOpen) closeCart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cartOpen, checkoutOpen]);

  useEffect(() => {
    document.body.style.overflow = cartOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [cartOpen]);

  return (
    <div className="app">
      <header className="header">
        <div className="container header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              👟
            </span>
            <span className="brand-name">Stride Supply</span>
          </div>
          <div className="header-actions">
            <label htmlFor="search" className="sr-only">
              Search products
            </label>
            <input
              id="search"
              type="search"
              className="search-input"
              placeholder="Search sneakers…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary cart-btn"
              onClick={openCart}
              aria-label={`Open cart, ${cartCount} items`}
            >
              <span aria-hidden="true">🛒</span>
              <span className="cart-btn-label">Cart</span>
              {cartCount > 0 && (
                <span className="cart-badge">{cartCount}</span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container">
            <h1>Find your perfect stride</h1>
            <p className="hero-sub">
              Premium running sneakers from the brands you trust. Pick your
              size and hit the road.
            </p>
          </div>
        </section>

        <section className="container section">
          <div className="filter-row">
            <h2 className="section-title">Shop all sneakers</h2>
            <div className="chips" role="group" aria-label="Filter by brand">
              {brands.map((b) => (
                <button
                  key={b}
                  type="button"
                  className={`chip ${category === b ? 'chip-active' : ''}`}
                  onClick={() => setCategory(b)}
                  aria-pressed={category === b}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state">
              <p>No sneakers match your search.</p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setSearch('');
                  setCategory('All');
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="product-grid">
              {filtered.map((product) => {
                const selected = selectedSizes[product.id];
                const hasError = sizeErrors[product.id];
                return (
                  <article className="card product-card" key={product.id}>
                    <div
                      className="product-visual"
                      style={{
                        background: `linear-gradient(135deg, ${product.gradient[0]}, ${product.gradient[1]})`,
                      }}
                      aria-hidden="true"
                    >
                      <span className="product-emoji">{product.emoji}</span>
                    </div>
                    <div className="product-body">
                      <p className="product-brand">{product.brand}</p>
                      <h3 className="product-name">{product.name}</h3>
                      <p className="product-detail">{product.detail}</p>
                      <p className="product-price">
                        {formatMoney(product.price)}
                      </p>

                      <div className="size-block">
                        <span className="size-label" id={`size-label-${product.id}`}>
                          Select size
                        </span>
                        <div
                          className="size-options"
                          role="group"
                          aria-labelledby={`size-label-${product.id}`}
                        >
                          {product.sizes.map((size) => (
                            <button
                              key={size}
                              type="button"
                              className={`size-btn ${
                                selected === size ? 'size-btn-active' : ''
                              }`}
                              onClick={() => handleSizeSelect(product.id, size)}
                              aria-pressed={selected === size}
                              aria-label={`Size ${size}`}
                            >
                              {size}
                            </button>
                          ))}
                        </div>
                        {hasError && (
                          <p className="field-error" role="alert">
                            Please choose a size first.
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary add-btn"
                        onClick={() => handleAddToCart(product)}
                      >
                        Add to cart
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <p>© {new Date().getFullYear()} Stride Supply. All rights reserved.</p>
          <p className="footer-note">Free returns within 30 days.</p>
        </div>
      </footer>

      {cartOpen && (
        <div className="drawer-root">
          <div
            className="overlay"
            onClick={closeCart}
            aria-hidden="true"
          />
          <aside
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Shopping cart"
          >
            <div className="drawer-header">
              <h2 className="drawer-title">Your cart</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={closeCart}
                aria-label="Close cart"
              >
                ✕
              </button>
            </div>

            <div className="drawer-body">
              {cart.length === 0 ? (
                <div className="empty-state">
                  <p>Your cart is empty. Add a pair to get started!</p>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={closeCart}
                  >
                    Browse sneakers
                  </button>
                </div>
              ) : (
                <ul className="cart-list">
                  {cart.map((item) => {
                    const product = products.find((p) => p.id === item.id);
                    if (!product) return null;
                    const lineTotal = product.price * item.qty;
                    return (
                      <li className="cart-line" key={item.key}>
                        <div
                          className="cart-thumb"
                          style={{
                            background: `linear-gradient(135deg, ${product.gradient[0]}, ${product.gradient[1]})`,
                          }}
                          aria-hidden="true"
                        >
                          {product.emoji}
                        </div>
                        <div className="cart-line-info">
                          <p className="cart-line-name">{product.name}</p>
                          <p className="cart-line-meta">
                            {product.brand} · Size {item.size}
                          </p>
                          <p className="cart-line-unit">
                            {formatMoney(product.price)} each
                          </p>
                          <div className="qty-row">
                            <div className="qty-controls">
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() =>
                                  dispatch({
                                    type: 'decrement',
                                    key: item.key,
                                  })
                                }
                                aria-label={`Decrease quantity of ${product.name}`}
                                disabled={item.qty <= 1}
                              >
                                −
                              </button>
                              <span className="qty-value" aria-live="polite">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() =>
                                  dispatch({
                                    type: 'increment',
                                    key: item.key,
                                  })
                                }
                                aria-label={`Increase quantity of ${product.name}`}
                              >
                                +
                              </button>
                            </div>
                            <span className="cart-line-total">
                              {formatMoney(lineTotal)}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="remove-btn"
                            onClick={() =>
                              dispatch({ type: 'remove', key: item.key })
                            }
                          >
                            Remove
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {cart.length > 0 && (
              <div className="drawer-footer">
                <div className="subtotal-row">
                  <span>Subtotal</span>
                  <span className="subtotal-value">
                    {formatMoney(subtotal)}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary checkout-btn"
                  onClick={() => setCheckoutOpen(true)}
                >
                  Checkout
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {checkoutOpen && (
        <CheckoutModal
          subtotal={subtotal}
          cartCount={cartCount}
          onClose={() => setCheckoutOpen(false)}
          onPlaced={() => {
            dispatch({ type: 'clear' });
            setCheckoutOpen(false);
            setOrderPlaced(true);
          }}
        />
      )}

      {orderPlaced && (
        <div className="toast" role="status">
          <span aria-hidden="true">✅</span> Thank you! Your order has been
          placed.
          <button
            type="button"
            className="toast-close"
            onClick={() => setOrderPlaced(false)}
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

function CheckoutModal({ subtotal, cartCount, onClose, onPlaced }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

  const validate = () => {
    const next = {};
    if (!name.trim()) next.name = 'Please enter your name.';
    if (!email.trim()) next.email = 'Please enter your email.';
    else if (!emailPattern.test(email.trim()))
      next.email = 'Please enter a valid email address.';
    return next;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    setTouched({ name: true, email: true });
    if (Object.keys(next).length === 0) {
      onPlaced();
    }
  };

  const handleBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const next = validate();
    setErrors(next);
  };

  return (
    <div className="modal-root">
      <div className="overlay" onClick={onClose} aria-hidden="true" />
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
      >
        <div className="drawer-header">
          <h2 className="drawer-title" id="checkout-title">
            Checkout
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close checkout"
          >
            ✕
          </button>
        </div>
        <div className="modal-body">
          <p className="checkout-summary">
            {cartCount} {cartCount === 1 ? 'item' : 'items'} · Subtotal{' '}
            <strong>{formatMoney(subtotal)}</strong>
          </p>
          <form onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label htmlFor="checkout-name">
                Full name <span className="required">*</span>
              </label>
              <input
                id="checkout-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => handleBlur('name')}
                aria-invalid={touched.name && !!errors.name}
                aria-describedby={
                  touched.name && errors.name ? 'name-error' : undefined
                }
              />
              {touched.name && errors.name && (
                <p className="field-error" id="name-error" role="alert">
                  {errors.name}
                </p>
              )}
            </div>
            <div className="form-field">
              <label htmlFor="checkout-email">
                Email <span className="required">*</span>
              </label>
              <input
                id="checkout-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => handleBlur('email')}
                aria-invalid={touched.email && !!errors.email}
                aria-describedby={
                  touched.email && errors.email ? 'email-error' : undefined
                }
              />
              {touched.email && errors.email && (
                <p className="field-error" id="email-error" role="alert">
                  {errors.email}
                </p>
              )}
            </div>
            <button type="submit" className="btn btn-primary place-btn">
              Place order
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default App;
