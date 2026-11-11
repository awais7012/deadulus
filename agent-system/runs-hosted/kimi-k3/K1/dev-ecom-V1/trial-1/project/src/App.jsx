import React, { useState, useEffect } from 'react';
import { products } from './data';

const money = (n) => '$' + Number(n ?? 0).toFixed(2);

class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <p style={{ padding: 24 }}>Something went wrong. We are looking into it, please try again later.</p>
      : this.props.children;
  }
}

const FILTERS = ['All', 'Light', 'Medium', 'Dark'];

function Header({ cartCount, onCartOpen }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="container header-inner">
        <a className="brand" href="#top" aria-label="Ember & Oak Coffee Roasters home">
          <span className="brand-mark" aria-hidden="true">☕</span>
          <span>Ember &amp; Oak</span>
        </a>
        <button
          type="button"
          className="menu-btn"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
        >
          ☰
        </button>
        <nav className={menuOpen ? 'nav nav-open' : 'nav'} aria-label="Main">
          <a href="#shop" onClick={() => setMenuOpen(false)}>Shop</a>
          <a href="#story" onClick={() => setMenuOpen(false)}>Our Story</a>
          <a href="#footer" onClick={() => setMenuOpen(false)}>Contact</a>
        </nav>
        <button type="button" className="btn btn-primary cart-btn" onClick={onCartOpen}>
          Cart <span className="badge" aria-label={`${cartCount} items in cart`}>{cartCount}</span>
        </button>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero" id="top">
      <div className="container">
        <h1>Small-batch coffee, roasted with care.</h1>
        <p>Fresh beans from family farms, roasted every Tuesday and shipped at peak flavour.</p>
        <a className="btn btn-primary" href="#shop">Browse the roasts</a>
      </div>
    </section>
  );
}

function FilterChips({ active, onChange }) {
  return (
    <div className="chips" role="group" aria-label="Filter by roast level">
      {FILTERS.map((f) => (
        <button
          key={f}
          type="button"
          className={active === f ? 'chip chip-active' : 'chip'}
          aria-pressed={active === f}
          onClick={() => onChange(f)}
        >
          {f}
        </button>
      ))}
    </div>
  );
}

function ProductCard({ product, onAdd }) {
  return (
    <article className="card">
      <div className="card-visual" style={{ background: `linear-gradient(135deg, ${product.gradient[0]}, ${product.gradient[1]})` }}>
        <span className="card-emoji" aria-hidden="true">{product.emoji}</span>
        <span className={`roast-tag roast-${product.roast.toLowerCase()}`}>{product.roast} roast</span>
      </div>
      <div className="card-body">
        <h3>{product.name}</h3>
        <p className="card-detail">{product.detail}</p>
        <p className="card-weight">{product.weight}</p>
        <div className="card-row">
          <span className="price">{money(product.price)}</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onAdd(product)}>
            Add to cart
          </button>
        </div>
      </div>
    </article>
  );
}

function ProductGrid({ items, onAdd }) {
  if (items.length === 0) {
    return <p className="empty-note">No coffees match this roast level right now — try another filter.</p>;
  }
  return (
    <div className="grid">
      {items.map((p) => <ProductCard key={p.id} product={p} onAdd={onAdd} />)}
    </div>
  );
}

function CartDrawer({ cart, open, onClose, onUpdate, onRemove, subtotal, onCheckout }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="drawer-root">
      <div className="overlay" onClick={onClose} aria-hidden="true" />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Shopping cart">
        <div className="drawer-head">
          <h2>Your cart</h2>
          <button type="button" className="icon-btn" aria-label="Close cart" onClick={onClose}>✕</button>
        </div>
        {cart.length === 0 ? (
          <div className="drawer-empty">
            <p>Your cart is empty — the kettle is ready when you are.</p>
            <button type="button" className="btn btn-outline" onClick={onClose}>Keep browsing</button>
          </div>
        ) : (
          <>
            <ul className="cart-list">
              {cart.map((item) => (
                <li key={item.id} className="cart-line">
                  <span className="cart-emoji" aria-hidden="true">{item.emoji}</span>
                  <div className="cart-info">
                    <strong>{item.name}</strong>
                    <span className="muted">{money(item.price)} · {item.weight}</span>
                    <div className="qty-row">
                      <button type="button" className="qty-btn" aria-label={`Decrease quantity of ${item.name}`} onClick={() => onUpdate(item.id, item.qty - 1)}>−</button>
                      <span className="qty-num">{item.qty}</span>
                      <button type="button" className="qty-btn" aria-label={`Increase quantity of ${item.name}`} onClick={() => onUpdate(item.id, item.qty + 1)}>+</button>
                      <button type="button" className="remove-btn" onClick={() => onRemove(item.id)}>Remove</button>
                    </div>
                  </div>
                  <span className="line-total">{money(item.price * item.qty)}</span>
                </li>
              ))}
            </ul>
            <div className="drawer-foot">
              <div className="subtotal-row">
                <span>Subtotal</span>
                <strong className="price">{money(subtotal)}</strong>
              </div>
              <button type="button" className="btn btn-primary btn-block" onClick={onCheckout}>Checkout</button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function CheckoutForm({ subtotal, cartCount, onPlaceOrder, onBack }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});

  const validate = (n, e) => {
    const errs = {};
    if (!n.trim()) errs.name = 'Please enter your name.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) errs.email = 'Please enter a valid email address.';
    return errs;
  };

  const handleSubmit = (ev) => {
    ev.preventDefault();
    const errs = validate(name, email);
    setErrors(errs);
    if (Object.keys(errs).length === 0) onPlaceOrder();
  };

  return (
    <form className="checkout-form" onSubmit={handleSubmit} noValidate>
      <h2>Checkout</h2>
      <p className="muted">Ordering {cartCount} item{cartCount === 1 ? '' : 's'} for a total of <strong className="price">{money(subtotal)}</strong>.</p>
      <div className="field">
        <label htmlFor="co-name">Name <span aria-hidden="true">*</span></label>
        <input
          id="co-name"
          type="text"
          value={name}
          required
          onChange={(e) => setName(e.target.value)}
          onBlur={() => setErrors(validate(name, email))}
        />
        {errors.name && <p className="field-error" role="alert">{errors.name}</p>}
      </div>
      <div className="field">
        <label htmlFor="co-email">Email <span aria-hidden="true">*</span></label>
        <input
          id="co-email"
          type="email"
          value={email}
          required
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => setErrors(validate(name, email))}
        />
        {errors.email && <p className="field-error" role="alert">{errors.email}</p>}
      </div>
      <div className="checkout-actions">
        <button type="button" className="btn btn-outline" onClick={onBack}>Back to cart</button>
        <button type="submit" className="btn btn-primary">Place order</button>
      </div>
    </form>
  );
}

function Main() {
  const [cart, setCart] = useState([]);
  const [filter, setFilter] = useState('All');
  const [cartOpen, setCartOpen] = useState(false);
  const [view, setView] = useState('cart'); // 'cart' | 'checkout' | 'thanks'

  const add = (p) => {
    setCart((l) => l.some((i) => i.id === p.id)
      ? l.map((i) => (i.id === p.id ? { ...i, qty: i.qty + 1 } : i))
      : [...l, { ...p, qty: 1 }]);
    setCartOpen(true);
    setView('cart');
  };
  const update = (id, qty) => setCart((l) => l.map((i) => (i.id === id ? { ...i, qty: Math.max(1, qty) } : i)));
  const remove = (id) => setCart((l) => l.filter((i) => i.id !== id));

  const cartCount = cart.reduce((n, i) => n + i.qty, 0);
  const subtotal = cart.reduce((s, i) => s + Number(i.price ?? 0) * i.qty, 0);
  const visible = filter === 'All' ? products : products.filter((p) => p.roast === filter);

  const closeDrawer = () => { setCartOpen(false); setView('cart'); };
  const placeOrder = () => { setCart([]); setView('thanks'); };

  return (
    <>
      <Header cartCount={cartCount} onCartOpen={() => { setCartOpen(true); setView('cart'); }} />
      <Hero />
      <main className="container main" id="shop">
        <div className="shop-head">
          <h2>Shop our coffees</h2>
          <FilterChips active={filter} onChange={setFilter} />
        </div>
        <ProductGrid items={visible} onAdd={add} />
        <section className="story" id="story">
          <h2>Our story</h2>
          <p>
            Ember &amp; Oak began in a garage with a secondhand roaster and a stubborn belief:
            great coffee should taste like where it comes from. We buy directly from small farms,
            pay above fair-trade rates, and roast in tiny batches so every bag lands on your
            doorstep within days of leaving the drum.
          </p>
        </section>
      </main>
      <footer className="site-footer" id="footer">
        <div className="container footer-inner">
          <p><strong>Ember &amp; Oak Coffee Roasters</strong></p>
          <p className="muted">14 Roastery Lane, Portland, OR · hello@emberandoak.example · Tue–Sat, 8am–4pm</p>
          <p className="muted">© 2025 Ember &amp; Oak. Brewed with patience.</p>
        </div>
      </footer>

      <CartDrawer
        cart={cart}
        open={cartOpen && view === 'cart'}
        onClose={closeDrawer}
        onUpdate={update}
        onRemove={remove}
        subtotal={subtotal}
        onCheckout={() => setView('checkout')}
      />

      {cartOpen && view === 'checkout' && (
        <div className="drawer-root">
          <div className="overlay" onClick={closeDrawer} aria-hidden="true" />
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="Checkout">
            <div className="drawer-head">
              <span />
              <button type="button" className="icon-btn" aria-label="Close checkout" onClick={closeDrawer}>✕</button>
            </div>
            <CheckoutForm
              subtotal={subtotal}
              cartCount={cartCount}
              onPlaceOrder={placeOrder}
              onBack={() => setView('cart')}
            />
          </aside>
        </div>
      )}

      {cartOpen && view === 'thanks' && (
        <div className="drawer-root">
          <div className="overlay" onClick={closeDrawer} aria-hidden="true" />
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="Order confirmation">
            <div className="drawer-head">
              <span />
              <button type="button" className="icon-btn" aria-label="Close confirmation" onClick={closeDrawer}>✕</button>
            </div>
            <div className="thanks">
              <span className="thanks-emoji" aria-hidden="true">🎉</span>
              <h2>Thank you!</h2>
              <p>Your order is in. We will roast, pack and ship your beans within 48 hours — a confirmation email is on its way.</p>
              <button type="button" className="btn btn-primary" onClick={closeDrawer}>Back to the shop</button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

export default function App() {
  return <ErrorBoundary><Main /></ErrorBoundary>;
}
