import { useEffect, useMemo, useReducer, useState } from 'react';
import { PRODUCTS, ROAST_FILTERS, formatMoney } from './data.js';

function cartReducer(state, action) {
  switch (action.type) {
    case 'add':
      return state.some((item) => item.id === action.id)
        ? state.map((item) =>
            item.id === action.id ? { ...item, qty: item.qty + 1 } : item
          )
        : [...state, { id: action.id, qty: 1 }];
    case 'increment':
      return state.map((item) =>
        item.id === action.id ? { ...item, qty: item.qty + 1 } : item
      );
    case 'decrement':
      return state.map((item) =>
        item.id === action.id ? { ...item, qty: Math.max(1, item.qty - 1) } : item
      );
    case 'remove':
      return state.filter((item) => item.id !== action.id);
    case 'clear':
      return [];
    default:
      return state;
  }
}

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function Header({ cartCount, onOpenCart }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <a className="brand" href="#top">
          <span className="brand-mark" aria-hidden="true">☕</span>
          <span>Ember &amp; Oak Coffee</span>
        </a>
        <button type="button" className="btn btn-primary cart-button" onClick={onOpenCart}>
          <span aria-hidden="true">🛒</span>
          <span>Cart</span>
          <span className="cart-badge" aria-label={`${cartCount} items in cart`}>
            {cartCount}
          </span>
        </button>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero">
      <div className="container">
        <h1>Small-batch coffee, roasted every Tuesday.</h1>
        <p>
          Eight single origins and blends, from bright and floral to deep and
          smoky — weighed, sealed and shipped within 24 hours of the roast.
        </p>
      </div>
    </section>
  );
}

function RoastFilters({ active, onChange }) {
  return (
    <div className="chips" role="group" aria-label="Filter by roast level">
      {ROAST_FILTERS.map((roast) => (
        <button
          key={roast}
          type="button"
          className={`chip${active === roast ? ' chip-active' : ''}`}
          aria-pressed={active === roast}
          onClick={() => onChange(roast)}
        >
          {roast === 'all' ? 'All roasts' : `${roast[0].toUpperCase()}${roast.slice(1)}`}
        </button>
      ))}
    </div>
  );
}

function ProductCard({ product, onAdd }) {
  return (
    <article className="card product-card">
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
        <div className="product-topline">
          <span className={`roast-tag roast-${product.roast}`}>{product.roast} roast</span>
          <span className="product-weight">{product.weight}</span>
        </div>
        <h3>{product.name}</h3>
        <p className="product-detail">{product.detail}</p>
        <div className="product-footer">
          <span className="price">{formatMoney(product.price)}</span>
          <button type="button" className="btn btn-primary" onClick={() => onAdd(product.id)}>
            Add to cart
          </button>
        </div>
      </div>
    </article>
  );
}

function CartLine({ item, product, dispatch }) {
  const lineTotal = product.price * item.qty;
  return (
    <li className="cart-line">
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
          {product.weight} · {formatMoney(product.price)} each
        </p>
        <div className="qty-row">
          <div className="qty-controls">
            <button
              type="button"
              className="qty-btn"
              aria-label={`Decrease quantity of ${product.name}`}
              onClick={() => dispatch({ type: 'decrement', id: item.id })}
            >
              −
            </button>
            <span className="qty-value" aria-live="polite">{item.qty}</span>
            <button
              type="button"
              className="qty-btn"
              aria-label={`Increase quantity of ${product.name}`}
              onClick={() => dispatch({ type: 'increment', id: item.id })}
            >
              +
            </button>
          </div>
          <span className="line-total">{formatMoney(lineTotal)}</span>
        </div>
      </div>
      <button
        type="button"
        className="remove-btn"
        aria-label={`Remove ${product.name} from cart`}
        onClick={() => dispatch({ type: 'remove', id: item.id })}
      >
        ✕
      </button>
    </li>
  );
}

function CheckoutForm({ subtotal, onPlaceOrder, onBack }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});

  function validate() {
    const next = {};
    if (!name.trim()) next.name = 'Please enter your name.';
    if (!email.trim()) next.email = 'Please enter your email.';
    else if (!EMAIL_PATTERN.test(email.trim())) next.email = 'That email does not look right.';
    return next;
  }

  function handleBlur(field) {
    const next = validate();
    setErrors((prev) => ({ ...prev, [field]: next[field] }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length === 0) {
      onPlaceOrder(name.trim());
    }
  }

  return (
    <form className="checkout-form" onSubmit={handleSubmit} noValidate>
      <p className="checkout-total">
        Order total: <strong>{formatMoney(subtotal)}</strong>
      </p>
      <div className="field">
        <label htmlFor="checkout-name">
          Name <span aria-hidden="true">*</span>
        </label>
        <input
          id="checkout-name"
          type="text"
          value={name}
          autoComplete="name"
          onChange={(e) => setName(e.target.value)}
          onBlur={() => handleBlur('name')}
          aria-invalid={Boolean(errors.name)}
        />
        {errors.name && (
          <p className="field-error" role="alert">{errors.name}</p>
        )}
      </div>
      <div className="field">
        <label htmlFor="checkout-email">
          Email <span aria-hidden="true">*</span>
        </label>
        <input
          id="checkout-email"
          type="email"
          value={email}
          autoComplete="email"
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => handleBlur('email')}
          aria-invalid={Boolean(errors.email)}
        />
        {errors.email && (
          <p className="field-error" role="alert">{errors.email}</p>
        )}
      </div>
      <div className="checkout-actions">
        <button type="button" className="btn btn-outline" onClick={onBack}>
          Back to cart
        </button>
        <button type="submit" className="btn btn-primary">
          Place order
        </button>
      </div>
    </form>
  );
}

function CartDrawer({ cart, dispatch, isOpen, onClose }) {
  const [view, setView] = useState('cart'); // 'cart' | 'checkout' | 'done'
  const [customerName, setCustomerName] = useState('');

  const lines = cart
    .map((item) => ({ item, product: PRODUCTS.find((p) => p.id === item.id) }))
    .filter((line) => line.product);

  const subtotal = lines.reduce(
    (sum, line) => sum + line.product.price * line.item.qty,
    0
  );

  useEffect(() => {
    if (!isOpen) return;
    function handleKey(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && view !== 'done') setView('cart');
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  function handlePlaceOrder(name) {
    setCustomerName(name);
    dispatch({ type: 'clear' });
    setView('done');
  }

  function handleClose() {
    onClose();
    setView('cart');
  }

  return (
    <div className={`drawer-root${isOpen ? ' drawer-open' : ''}`} aria-hidden={!isOpen}>
      <div className="drawer-overlay" onClick={handleClose} />
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
      >
        <div className="drawer-header">
          <h2>
            {view === 'cart' && 'Your cart'}
            {view === 'checkout' && 'Checkout'}
            {view === 'done' && 'Order placed'}
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close cart"
            onClick={handleClose}
          >
            ✕
          </button>
        </div>

        <div className="drawer-body">
          {view === 'cart' && (
            <>
              {lines.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-emoji" aria-hidden="true">🫘</span>
                  <p>Your cart is empty — the kettle is on, though.</p>
                  <button type="button" className="btn btn-outline" onClick={handleClose}>
                    Browse coffees
                  </button>
                </div>
              ) : (
                <ul className="cart-list">
                  {lines.map(({ item, product }) => (
                    <CartLine
                      key={item.id}
                      item={item}
                      product={product}
                      dispatch={dispatch}
                    />
                  ))}
                </ul>
              )}
            </>
          )}

          {view === 'checkout' && (
            <CheckoutForm
              subtotal={subtotal}
              onPlaceOrder={handlePlaceOrder}
              onBack={() => setView('cart')}
            />
          )}

          {view === 'done' && (
            <div className="empty-state">
              <span className="empty-emoji" aria-hidden="true">🎉</span>
              <p>
                Thanks{customerName ? `, ${customerName}` : ''}! Your order is in
                the roast queue — a confirmation email is on its way.
              </p>
              <button type="button" className="btn btn-primary" onClick={handleClose}>
                Keep browsing
              </button>
            </div>
          )}
        </div>

        {view === 'cart' && lines.length > 0 && (
          <div className="drawer-footer">
            <div className="subtotal-row">
              <span>Subtotal</span>
              <span className="subtotal-value">{formatMoney(subtotal)}</span>
            </div>
            <p className="shipping-note">Free shipping on orders over $30.</p>
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => setView('checkout')}
            >
              Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <p>
          <strong>Ember &amp; Oak Coffee</strong> · 14 Roastery Lane, Portland, OR
        </p>
        <p className="footer-muted">
          Roasted Tuesdays · Open Mon–Sat, 7am–4pm · hello@emberandoak.coffee
        </p>
      </div>
    </footer>
  );
}

export default function App() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [filter, setFilter] = useState('all');
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState('');

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  const visibleProducts = useMemo(
    () =>
      filter === 'all'
        ? PRODUCTS
        : PRODUCTS.filter((product) => product.roast === filter),
    [filter]
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  function handleAdd(id) {
    dispatch({ type: 'add', id });
    const product = PRODUCTS.find((p) => p.id === id);
    setToast(`${product ? product.name : 'Coffee'} added to cart`);
  }

  return (
    <div id="top">
      <Header cartCount={cartCount} onOpenCart={() => setCartOpen(true)} />
      <main>
        <Hero />
        <section className="container shop-section" aria-label="Coffee catalogue">
          <div className="shop-toolbar">
            <h2>Our coffees</h2>
            <RoastFilters active={filter} onChange={setFilter} />
          </div>
          {visibleProducts.length === 0 ? (
            <p className="no-results">No coffees match that roast right now.</p>
          ) : (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <ProductCard key={product.id} product={product} onAdd={handleAdd} />
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer />
      <CartDrawer
        cart={cart}
        dispatch={dispatch}
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
      />
      <div
        className={`toast${toast ? ' toast-visible' : ''}`}
        role="status"
        aria-live="polite"
      >
        {toast}
      </div>
    </div>
  );
}
