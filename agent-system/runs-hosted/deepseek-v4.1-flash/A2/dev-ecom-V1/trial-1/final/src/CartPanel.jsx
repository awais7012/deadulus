import { useEffect, useRef, useState } from 'react';

export default function CartPanel({
  open,
  items,
  products,
  onClose,
  onIncrease,
  onDecrease,
  onRemove,
  onCheckout,
}) {
  const closeRef = useRef(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '' });
  const [errors, setErrors] = useState({});
  const [placed, setPlaced] = useState(false);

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
      const t = setTimeout(() => closeRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
    setCheckoutOpen(false);
    setPlaced(false);
    setErrors({});
  }, [open]);

  const lines = items
    .map((item) => {
      const product = products.find((p) => p.id === item.id);
      if (!product) return null;
      return { ...product, qty: item.qty, lineTotal: product.price * item.qty };
    })
    .filter(Boolean);

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0) || 0;
  const totalCount = items.reduce((sum, i) => sum + i.qty, 0) || 0;

  function validate() {
    const next = {};
    if (!form.name.trim()) next.name = 'Please enter your name.';
    if (!form.email.trim()) next.email = 'Please enter your email.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      next.email = 'Please enter a valid email address.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handlePlaceOrder(e) {
    e.preventDefault();
    if (!validate()) return;
    setPlaced(true);
    onCheckout();
  }

  return (
    <>
      <div
        className={`overlay${open ? ' overlay--show' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`drawer${open ? ' drawer--open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        aria-hidden={!open}
      >
        <header className="drawer__head">
          <h2 className="drawer__title">
            Your cart
            {totalCount > 0 && <span className="drawer__count">{totalCount}</span>}
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close cart"
            ref={closeRef}
          >
            ✕
          </button>
        </header>

        <div className="drawer__body">
          {placed ? (
            <div className="empty">
              <span className="empty__emoji" aria-hidden="true">🎉</span>
              <h3>Thank you, {form.name.trim()}!</h3>
              <p className="muted">
                Your order is confirmed. A receipt is on its way to {form.email.trim()}.
              </p>
              <button type="button" className="btn btn--primary" onClick={onClose}>
                Keep shopping
              </button>
            </div>
          ) : lines.length === 0 ? (
            <div className="empty">
              <span className="empty__emoji" aria-hidden="true">🛒</span>
              <h3>Your cart is empty</h3>
              <p className="muted">
                Add a bag of freshly roasted beans to get started.
              </p>
              <button type="button" className="btn btn--outline" onClick={onClose}>
                Browse coffee
              </button>
            </div>
          ) : (
            <ul className="cart-list">
              {lines.map((line) => (
                <li key={line.id} className="cart-item">
                  <div
                    className="cart-item__thumb"
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${line.gradient[0]}, ${line.gradient[1]})`,
                    }}
                    aria-hidden="true"
                  >
                    {line.emoji}
                  </div>
                  <div className="cart-item__info">
                    <p className="cart-item__name">{line.name}</p>
                    <p className="cart-item__sub">
                      {line.weight} · ${line.price.toFixed(2)} each
                    </p>
                    <div className="qty">
                      <button
                        type="button"
                        className="qty__btn"
                        onClick={() => onDecrease(line.id)}
                        aria-label={`Decrease quantity of ${line.name}`}
                      >
                        −
                      </button>
                      <span className="qty__value" aria-live="polite">
                        {line.qty}
                      </span>
                      <button
                        type="button"
                        className="qty__btn"
                        onClick={() => onIncrease(line.id)}
                        aria-label={`Increase quantity of ${line.name}`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="cart-item__right">
                    <span className="cart-item__total">${line.lineTotal.toFixed(2)}</span>
                    <button
                      type="button"
                      className="link-danger"
                      onClick={() => onRemove(line.id)}
                      aria-label={`Remove ${line.name} from cart`}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {!placed && lines.length > 0 && (
          <footer className="drawer__foot">
            {!checkoutOpen ? (
              <>
                <div className="totals">
                  <span>Subtotal</span>
                  <span className="totals__value">${subtotal.toFixed(2)}</span>
                </div>
                <p className="drawer__note muted">Shipping calculated at checkout.</p>
                <button
                  type="button"
                  className="btn btn--primary btn--block"
                  onClick={() => setCheckoutOpen(true)}
                >
                  Checkout
                </button>
              </>
            ) : (
              <form className="checkout" onSubmit={handlePlaceOrder} noValidate>
                <h3 className="checkout__title">Order summary</h3>
                <div className="totals">
                  <span>{totalCount} item{totalCount === 1 ? '' : 's'}</span>
                  <span className="totals__value">${subtotal.toFixed(2)}</span>
                </div>
                <label className="field">
                  <span className="field__label">Full name</span>
                  <input
                    className={`field__input${errors.name ? ' field__input--error' : ''}`}
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ada Lovelace"
                    aria-invalid={!!errors.name}
                  />
                  {errors.name && <span className="field__error">{errors.name}</span>}
                </label>
                <label className="field">
                  <span className="field__label">Email</span>
                  <input
                    className={`field__input${errors.email ? ' field__input--error' : ''}`}
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="ada@example.com"
                    aria-invalid={!!errors.email}
                  />
                  {errors.email && <span className="field__error">{errors.email}</span>}
                </label>
                <div className="checkout__actions">
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => setCheckoutOpen(false)}
                  >
                    Back
                  </button>
                  <button type="submit" className="btn btn--primary">
                    Place order
                  </button>
                </div>
              </form>
            )}
          </footer>
        )}
      </aside>
    </>
  );
}
