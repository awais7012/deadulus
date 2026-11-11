import { useEffect, useMemo, useReducer, useState } from 'react';
import { products, roastLevels } from './data.js';

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

function formatMoney(value) {
  return money.format(Number(value) || 0);
}

function cartReducer(state, action) {
  switch (action.type) {
    case 'add':
      return state.some((i) => i.id === action.id)
        ? state.map((i) =>
            i.id === action.id ? { ...i, qty: i.qty + 1 } : i
          )
        : [...state, { id: action.id, qty: 1 }];
    case 'increment':
      return state.map((i) =>
        i.id === action.id ? { ...i, qty: i.qty + 1 } : i
      );
    case 'decrement':
      return state.map((i) =>
        i.id === action.id ? { ...i, qty: Math.max(1, i.qty - 1) } : i
      );
    case 'remove':
      return state.filter((i) => i.id !== action.id);
    case 'clear':
      return [];
    default:
      return state;
  }
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function App() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [roast, setRoast] = useState('all');
  const [cartOpen, setCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [form, setForm] = useState({ name: '', email: '' });
  const [errors, setErrors] = useState({});

  const visibleProducts = useMemo(
    () => (roast === 'all' ? products : products.filter((p) => p.roast === roast)),
    [roast]
  );

  const cartLines = useMemo(
    () =>
      cart
        .map((item) => {
          const product = products.find((p) => p.id === item.id);
          if (!product) return null;
          return { ...product, qty: item.qty, lineTotal: product.price * item.qty };
        })
        .filter(Boolean),
    [cart]
  );

  const itemCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = cartLines.reduce((sum, l) => sum + l.lineTotal, 0);

  useEffect(() => {
    if (!cartOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setCartOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cartOpen]);

  function openCart() {
    setCheckoutOpen(false);
    setOrderPlaced(false);
    setCartOpen(true);
  }

  function closeCart() {
    setCartOpen(false);
    setCheckoutOpen(false);
    setOrderPlaced(false);
    setErrors({});
  }

  function validate(values) {
    const next = {};
    if (!values.name.trim()) next.name = 'Please enter your name.';
    if (!values.email.trim()) {
      next.email = 'Please enter your email.';
    } else if (!EMAIL_RE.test(values.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    return next;
  }

  function handleBlur(e) {
    const { name } = e.target;
    const fieldErrors = validate(form);
    setErrors((prev) => ({ ...prev, [name]: fieldErrors[name] }));
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handlePlaceOrder(e) {
    e.preventDefault();
    const next = validate(form);
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setOrderPlaced(true);
    setForm({ name: '', email: '' });
    dispatch({ type: 'clear' });
  }

  return (
    <>
      <header className="header">
        <div className="container header-inner">
          <a className="brand" href="#top">
            <span className="brand-mark" aria-hidden="true">☕</span>
            Ember &amp; Oak Roasters
          </a>

          <nav className="nav" aria-label="Primary">
            <ul className="nav-list">
              <li><a href="#shop">Shop</a></li>
              <li><a href="#roasts">Roasts</a></li>
              <li><a href="#about">About</a></li>
            </ul>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="nav-toggle"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span aria-hidden="true">{menuOpen ? '✕' : '☰'}</span>
              Menu
            </button>
            <button
              type="button"
              className="cart-button"
              onClick={openCart}
              aria-label={`Open cart, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
            >
              <span aria-hidden="true">🛒</span>
              Cart
              <span className="cart-badge">{itemCount}</span>
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="container mobile-nav" id="mobile-nav">
            <ul>
              <li><a href="#shop" onClick={() => setMenuOpen(false)}>Shop</a></li>
              <li><a href="#roasts" onClick={() => setMenuOpen(false)}>Roasts</a></li>
              <li><a href="#about" onClick={() => setMenuOpen(false)}>About</a></li>
            </ul>
          </div>
        )}
      </header>

      <main id="top">
        <section className="hero">
          <div className="container">
            <span className="hero-eyebrow">Roasted fresh every Tuesday</span>
            <h1>Small-batch coffee, roasted to your taste.</h1>
            <p>
              Single-origin beans and house blends, roasted in small batches and
              shipped within 48 hours. Pick a roast level and build your box.
            </p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#shop">Shop the roasts</a>
              <a className="btn btn-secondary" href="#about">Our story</a>
            </div>
          </div>
        </section>

        <section className="section" id="shop">
          <div className="container">
            <div className="section-head">
              <div>
                <h2>Our coffee</h2>
                <p>Eight roasts, from bright and floral to deep and bold.</p>
              </div>
            </div>

            <div className="chips" id="roasts" role="group" aria-label="Filter by roast level">
              {roastLevels.map((level) => (
                <button
                  key={level}
                  type="button"
                  className="chip"
                  aria-pressed={roast === level}
                  onClick={() => setRoast(level)}
                >
                  {level === 'all' ? 'All roasts' : level}
                </button>
              ))}
            </div>

            {visibleProducts.length === 0 ? (
              <div className="empty">
                <div className="empty-emoji" aria-hidden="true">🔍</div>
                <h3>No coffees match that roast</h3>
                <p>Try a different roast level to see more of our beans.</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setRoast('all')}
                >
                  Show all roasts
                </button>
              </div>
            ) : (
              <div className="grid">
                {visibleProducts.map((product) => (
                  <article className="card" key={product.id}>
                    <div
                      className="card-visual"
                      aria-hidden="true"
                      style={{
                        background: `linear-gradient(135deg, ${product.gradient[0]}, ${product.gradient[1]})`,
                      }}
                    >
                      {product.emoji}
                    </div>
                    <div className="card-body">
                      <div className="card-top">
                        <h3 className="card-name">{product.name}</h3>
                        <span className="roast-tag" data-roast={product.roast}>
                          {product.roast}
                        </span>
                      </div>
                      <p className="card-detail">{product.detail}</p>
                      <p className="card-meta">{product.weight} bag</p>
                      <div className="card-foot">
                        <span className="price">{formatMoney(product.price)}</span>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => dispatch({ type: 'add', id: product.id })}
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

        <section className="section" id="about">
          <div className="container">
            <div className="section-head">
              <div>
                <h2>Roasted with care</h2>
                <p>
                  We source directly from small farms and roast in small batches
                  so every bag reaches you at its peak. Free shipping on orders
                  over $40.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <h3>Ember &amp; Oak Roasters</h3>
              <p>Small-batch coffee roasted in Portland since 2014.</p>
            </div>
            <div>
              <h3>Shop</h3>
              <ul>
                <li><a href="#shop">All coffee</a></li>
                <li><a href="#roasts">Roast levels</a></li>
                <li><a href="#about">Subscriptions</a></li>
              </ul>
            </div>
            <div>
              <h3>Visit</h3>
              <ul>
                <li>128 Alder Street</li>
                <li>Portland, OR 97204</li>
                <li>Open daily 7am – 6pm</li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            © {new Date().getFullYear()} Ember &amp; Oak Roasters. All rights reserved.
          </div>
        </div>
      </footer>

      {cartOpen && (
        <>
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
            <div className="drawer-head">
              <h2>Your cart</h2>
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
              {orderPlaced ? (
                <div className="success">
                  <div className="success-emoji" aria-hidden="true">🎉</div>
                  <h3>Thank you for your order!</h3>
                  <p>
                    We&apos;ve received your order and will send a confirmation
                    email shortly. Your coffee ships within 48 hours.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ marginTop: '24px' }}
                    onClick={closeCart}
                  >
                    Continue shopping
                  </button>
                </div>
              ) : checkoutOpen ? (
                <form onSubmit={handlePlaceOrder} noValidate>
                  <h3 style={{ marginBottom: '16px' }}>Checkout details</h3>
                  <div className="field">
                    <label htmlFor="name">Full name</label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      value={form.name}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? 'name-error' : undefined}
                      autoComplete="name"
                    />
                    {errors.name && (
                      <span className="error" id="name-error" role="alert">
                        {errors.name}
                      </span>
                    )}
                  </div>
                  <div className="field">
                    <label htmlFor="email">Email address</label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      value={form.email}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? 'email-error' : undefined}
                      autoComplete="email"
                    />
                    {errors.email && (
                      <span className="error" id="email-error" role="alert">
                        {errors.email}
                      </span>
                    )}
                  </div>
                  <div className="subtotal-row">
                    <span>Order total</span>
                    <span className="subtotal-value">{formatMoney(subtotal)}</span>
                  </div>
                  <button type="submit" className="btn btn-primary btn-block">
                    Place order
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-block"
                    style={{ marginTop: '8px' }}
                    onClick={() => setCheckoutOpen(false)}
                  >
                    Back to cart
                  </button>
                </form>
              ) : cartLines.length === 0 ? (
                <div className="empty">
                  <div className="empty-emoji" aria-hidden="true">🛒</div>
                  <h3>Your cart is empty</h3>
                  <p>Add a bag of coffee and it will show up here.</p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={closeCart}
                  >
                    Browse the roasts
                  </button>
                </div>
              ) : (
                cartLines.map((line) => (
                  <div className="cart-line" key={line.id}>
                    <div
                      className="cart-thumb"
                      aria-hidden="true"
                      style={{
                        background: `linear-gradient(135deg, ${line.gradient[0]}, ${line.gradient[1]})`,
                      }}
                    >
                      {line.emoji}
                    </div>
                    <div>
                      <div className="cart-line-name">{line.name}</div>
                      <div className="cart-line-unit">
                        {formatMoney(line.price)} · {line.weight}
                      </div>
                      <div className="cart-line-controls">
                        <div className="qty">
                          <button
                            type="button"
                            className="qty-btn"
                            onClick={() => dispatch({ type: 'decrement', id: line.id })}
                            aria-label={`Decrease quantity of ${line.name}`}
                          >
                            −
                          </button>
                          <span className="qty-value">{line.qty}</span>
                          <button
                            type="button"
                            className="qty-btn"
                            onClick={() => dispatch({ type: 'increment', id: line.id })}
                            aria-label={`Increase quantity of ${line.name}`}
                          >
                            +
                          </button>
                        </div>
                        <span className="line-total">{formatMoney(line.lineTotal)}</span>
                      </div>
                      <button
                        type="button"
                        className="remove-btn"
                        onClick={() => dispatch({ type: 'remove', id: line.id })}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {!orderPlaced && !checkoutOpen && cartLines.length > 0 && (
              <div className="drawer-foot">
                <div className="subtotal-row">
                  <span>Subtotal ({itemCount} item{itemCount === 1 ? '' : 's'})</span>
                  <span className="subtotal-value">{formatMoney(subtotal)}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={() => setCheckoutOpen(true)}
                >
                  Checkout
                </button>
              </div>
            )}
          </aside>
        </>
      )}
    </>
  );
}
