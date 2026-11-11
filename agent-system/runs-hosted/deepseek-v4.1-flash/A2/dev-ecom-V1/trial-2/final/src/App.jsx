import { useMemo, useReducer, useState } from 'react';
import { products, roastLevels } from './data.js';

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

function formatMoney(value) {
  return currency.format(Number(value) || 0);
}

function cartReducer(state, action) {
  switch (action.type) {
    case 'add': {
      const existing = state.find((item) => item.id === action.id);
      if (existing) {
        return state.map((item) =>
          item.id === action.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...state, { id: action.id, qty: 1 }];
    }
    case 'increment':
      return state.map((item) =>
        item.id === action.id ? { ...item, qty: item.qty + 1 } : item
      );
    case 'decrement':
      return state.map((item) =>
        item.id === action.id
          ? { ...item, qty: Math.max(1, item.qty - 1) }
          : item
      );
    case 'remove':
      return state.filter((item) => item.id !== action.id);
    case 'clear':
      return [];
    default:
      return state;
  }
}

function Header({ cartCount, onOpenCart }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            ☕
          </span>
          <div className="brand-text">
            <div className="brand-name">Roast &amp; Co.</div>
            <div className="brand-tag">Small-batch coffee roasters</div>
          </div>
        </div>
        <button
          type="button"
          className="cart-button"
          onClick={onOpenCart}
          aria-label={`Open cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
        >
          <span aria-hidden="true">🛒</span>
          <span>Cart</span>
          <span className="cart-badge num">{cartCount}</span>
        </button>
      </div>
    </header>
  );
}

function FilterChips({ activeRoast, onChange }) {
  return (
    <div className="filters" role="group" aria-label="Filter by roast level">
      <span className="filters-label">Roast</span>
      {roastLevels.map((level) => {
        const isActive = activeRoast === level.id;
        return (
          <button
            key={level.id}
            type="button"
            className={`chip${isActive ? ' is-active' : ''}`}
            aria-pressed={isActive}
            onClick={() => onChange(level.id)}
          >
            {level.label}
          </button>
        );
      })}
    </div>
  );
}

function ProductCard({ product, onAdd }) {
  return (
    <article className="product-card">
      <div
        className="product-visual"
        style={{ background: product.gradient }}
        role="img"
        aria-label={`${product.name} packaging`}
      >
        <span aria-hidden="true">{product.image}</span>
      </div>
      <div className="product-body">
        <h3 className="product-name">{product.name}</h3>
        <p className="product-notes">{product.notes}</p>
        <div className="product-meta">
          <span className="roast-tag">
            <span className={`roast-dot ${product.roast}`} aria-hidden="true" />
            {product.roast} roast
          </span>
          <span className="weight-tag">{product.weight}</span>
        </div>
        <div className="product-footer">
          <span className="price">{formatMoney(product.price)}</span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onAdd(product.id)}
          >
            Add to cart
          </button>
        </div>
      </div>
    </article>
  );
}

function CartLine({ line, onIncrement, onDecrement, onRemove }) {
  const { product, qty } = line;
  const lineTotal = product.price * qty;

  return (
    <li className="cart-item">
      <div
        className="cart-thumb"
        style={{ background: product.gradient }}
        aria-hidden="true"
      >
        {product.image}
      </div>
      <div className="cart-item-main">
        <div className="cart-item-top">
          <div>
            <div className="cart-item-name">{product.name}</div>
            <div className="cart-item-unit">
              {formatMoney(product.price)} · {product.weight}
            </div>
          </div>
          <span className="line-total">{formatMoney(lineTotal)}</span>
        </div>
        <div className="cart-item-controls">
          <div className="qty-group">
            <button
              type="button"
              className="qty-button"
              onClick={() => onDecrement(product.id)}
              disabled={qty <= 1}
              aria-label={`Decrease quantity of ${product.name}`}
            >
              −
            </button>
            <span className="qty-value num" aria-live="polite">
              {qty}
            </span>
            <button
              type="button"
              className="qty-button"
              onClick={() => onIncrement(product.id)}
              aria-label={`Increase quantity of ${product.name}`}
            >
              +
            </button>
          </div>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => onRemove(product.id)}
          >
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}

function CheckoutForm({ total, onPlaceOrder, onCancel }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});

  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!name.trim()) {
      nextErrors.name = 'Please enter your name.';
    }
    if (!email.trim()) {
      nextErrors.email = 'Please enter your email.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) {
      onPlaceOrder({ name: name.trim(), email: email.trim() });
    }
  }

  return (
    <form className="checkout-form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="checkout-name">Full name</label>
        <input
          id="checkout-name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Alex Morgan"
          autoComplete="name"
        />
        {errors.name && <span className="field-error">{errors.name}</span>}
      </div>
      <div className="field">
        <label htmlFor="checkout-email">Email address</label>
        <input
          id="checkout-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="alex@example.com"
          autoComplete="email"
        />
        {errors.email && <span className="field-error">{errors.email}</span>}
      </div>
      <div className="form-actions">
        <button type="button" className="btn btn-outline" onClick={onCancel}>
          Back
        </button>
        <button type="submit" className="btn btn-primary">
          Place order · {formatMoney(total)}
        </button>
      </div>
    </form>
  );
}

function CartPanel({
  isOpen,
  lines,
  total,
  itemCount,
  onClose,
  onIncrement,
  onDecrement,
  onRemove,
  onClear,
}) {
  const [view, setView] = useState('cart');
  const [order, setOrder] = useState(null);

  function handleClose() {
    setView('cart');
    setOrder(null);
    onClose();
  }

  function handlePlaceOrder(details) {
    setOrder(details);
    onClear();
  }

  return (
    <>
      <div
        className={`overlay${isOpen ? ' is-open' : ''}`}
        onClick={handleClose}
        aria-hidden="true"
      />
      <aside
        className={`cart-drawer${isOpen ? ' is-open' : ''}`}
        aria-label="Shopping cart"
        aria-hidden={!isOpen}
      >
        <div className="cart-head">
          <h2>Your cart</h2>
          <button
            type="button"
            className="icon-button"
            onClick={handleClose}
            aria-label="Close cart"
          >
            ✕
          </button>
        </div>

        <div className="cart-body">
          {order ? (
            <div className="thank-you">
              <span className="thank-you-icon" aria-hidden="true">
                🎉
              </span>
              <h3>Thank you, {order.name}!</h3>
              <p>
                Your order is confirmed. A receipt is on its way to{' '}
                <strong>{order.email}</strong>.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleClose}
              >
                Continue shopping
              </button>
            </div>
          ) : view === 'checkout' ? (
            <CheckoutForm
              total={total}
              onPlaceOrder={handlePlaceOrder}
              onCancel={() => setView('cart')}
            />
          ) : lines.length === 0 ? (
            <div className="cart-empty">
              <span className="cart-empty-icon" aria-hidden="true">
                🛒
              </span>
              <h3>Your cart is empty</h3>
              <p>Add a bag of freshly roasted coffee to get started.</p>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleClose}
              >
                Browse coffee
              </button>
            </div>
          ) : (
            <ul className="cart-list">
              {lines.map((line) => (
                <CartLine
                  key={line.product.id}
                  line={line}
                  onIncrement={onIncrement}
                  onDecrement={onDecrement}
                  onRemove={onRemove}
                />
              ))}
            </ul>
          )}
        </div>

        {!order && view === 'cart' && lines.length > 0 && (
          <div className="cart-foot">
            <div className="total-row">
              <span>Subtotal ({itemCount} items)</span>
              <span className="total-value">{formatMoney(total)}</span>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => setView('checkout')}
            >
              Checkout
            </button>
            <p className="cart-note">Free shipping on orders over $40.</p>
          </div>
        )}
      </aside>
    </>
  );
}

export default function App() {
  const [activeRoast, setActiveRoast] = useState('all');
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const filteredProducts = useMemo(() => {
    if (activeRoast === 'all') {
      return products;
    }
    return products.filter((product) => product.roast === activeRoast);
  }, [activeRoast]);

  const cartLines = useMemo(
    () =>
      cart
        .map((item) => {
          const product = products.find((entry) => entry.id === item.id);
          return product ? { product, qty: item.qty } : null;
        })
        .filter(Boolean),
    [cart]
  );

  const cartTotal = useMemo(
    () =>
      cartLines.reduce(
        (sum, line) => sum + (Number(line.product.price) || 0) * line.qty,
        0
      ),
    [cartLines]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );

  function handleAdd(id) {
    dispatch({ type: 'add', id });
    setIsCartOpen(true);
  }

  return (
    <>
      <Header cartCount={cartCount} onOpenCart={() => setIsCartOpen(true)} />

      <main>
        <section className="hero">
          <div className="container">
            <span className="hero-eyebrow">Roasted this week</span>
            <h1>Fresh coffee, roasted to order.</h1>
            <p>
              Eight single-origin and blended coffees, roasted in small batches
              and shipped within 24 hours. Pick your roast and we&apos;ll do the
              rest.
            </p>
          </div>
        </section>

        <section className="container" aria-labelledby="shop-heading">
          <h2 id="shop-heading" className="sr-only">
            Shop coffee
          </h2>
          <FilterChips activeRoast={activeRoast} onChange={setActiveRoast} />
          <div className="section-head">
            <h3>
              {activeRoast === 'all'
                ? 'All coffees'
                : `${
                    roastLevels.find((level) => level.id === activeRoast)
                      ?.label || ''
                  } roast`}
            </h3>
            <span className="result-count num">
              {filteredProducts.length} product
              {filteredProducts.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="product-grid">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAdd={handleAdd}
              />
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <div className="footer-brand">Roast &amp; Co.</div>
            <div className="footer-note">
              © {new Date().getFullYear()} Roast &amp; Co. Coffee Roasters.
            </div>
          </div>
          <ul className="footer-links">
            <li>
              <a href="#shop-heading">Shop</a>
            </li>
            <li>
              <a href="#shop-heading">Shipping</a>
            </li>
            <li>
              <a href="#shop-heading">Contact</a>
            </li>
          </ul>
        </div>
      </footer>

      <CartPanel
        isOpen={isCartOpen}
        lines={cartLines}
        total={cartTotal}
        itemCount={cartCount}
        onClose={() => setIsCartOpen(false)}
        onIncrement={(id) => dispatch({ type: 'increment', id })}
        onDecrement={(id) => dispatch({ type: 'decrement', id })}
        onRemove={(id) => dispatch({ type: 'remove', id })}
        onClear={() => dispatch({ type: 'clear' })}
      />
    </>
  );
}
