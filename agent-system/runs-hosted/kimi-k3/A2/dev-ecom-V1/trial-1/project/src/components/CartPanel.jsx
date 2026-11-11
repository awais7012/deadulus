import { useState } from 'react';

export default function CartPanel({
  isOpen,
  items,
  total,
  onClose,
  onIncrement,
  onDecrement,
  onRemove,
  onPlaceOrder,
}) {
  const [view, setView] = useState('cart'); // 'cart' | 'checkout' | 'success'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});

  const itemCount = items.reduce((sum, item) => sum + item.qty, 0);

  const handleClose = () => {
    onClose();
    setView('cart');
    setErrors({});
  };

  const handlePlaceOrder = (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (name.trim().length < 2) nextErrors.name = 'Please enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) {
      onPlaceOrder();
      setView('success');
      setName('');
      setEmail('');
    }
  };

  return (
    <>
      <div
        className={`overlay${isOpen ? ' open' : ''}`}
        onClick={handleClose}
        aria-hidden="true"
      />
      <aside
        className={`drawer${isOpen ? ' open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
      >
        <div className="drawer-header">
          <h2>
            {view === 'checkout' ? 'Checkout' : view === 'success' ? 'Order placed' : 'Your cart'}
          </h2>
          <button type="button" className="drawer-close" onClick={handleClose} aria-label="Close cart">
            ✕
          </button>
        </div>

        {view === 'success' ? (
          <div className="drawer-body">
            <div className="order-success">
              <span className="order-success-icon" aria-hidden="true">✓</span>
              <h3>Thank you!</h3>
              <p>Your order is confirmed. We&apos;ll roast and ship your beans within 24 hours.</p>
              <button type="button" className="btn-secondary" onClick={handleClose}>
                Continue shopping
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="drawer-body">
            <div className="cart-empty">
              <span className="cart-empty-icon" aria-hidden="true">🛒</span>
              <h3>Your cart is empty</h3>
              <p>Add a bag of freshly roasted coffee to get started.</p>
              <button type="button" className="btn-secondary" onClick={handleClose}>
                Browse coffees
              </button>
            </div>
          </div>
        ) : view === 'checkout' ? (
          <>
            <div className="drawer-body">
              <div className="checkout-summary">
                {items.map((item) => (
                  <div className="checkout-summary-row" key={item.id}>
                    <span>{item.name} × {item.qty}</span>
                    <span>${(item.price * item.qty).toFixed(2)}</span>
                  </div>
                ))}
                <div className="checkout-summary-row grand">
                  <span>Total</span>
                  <span>${total.toFixed(2)}</span>
                </div>
              </div>
              <form onSubmit={handlePlaceOrder} noValidate>
                <div className="field">
                  <label htmlFor="checkout-name">Full name</label>
                  <input
                    id="checkout-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={errors.name ? 'invalid' : ''}
                    autoComplete="name"
                  />
                  {errors.name && <span className="field-error">{errors.name}</span>}
                </div>
                <div className="field">
                  <label htmlFor="checkout-email">Email</label>
                  <input
                    id="checkout-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={errors.email ? 'invalid' : ''}
                    autoComplete="email"
                  />
                  {errors.email && <span className="field-error">{errors.email}</span>}
                </div>
                <div className="checkout-actions">
                  <button type="button" className="btn-secondary" onClick={() => setView('cart')}>
                    Back
                  </button>
                  <button type="submit" className="checkout-btn">
                    Place order
                  </button>
                </div>
              </form>
            </div>
          </>
        ) : (
          <>
            <div className="drawer-body">
              {items.map((item) => (
                <div className="cart-line" key={item.id}>
                  <div className="cart-line-visual" style={{ background: item.gradient }} aria-hidden="true">
                    {item.emoji}
                  </div>
                  <div className="cart-line-info">
                    <div className="cart-line-name">{item.name}</div>
                    <div className="cart-line-unit">
                      ${item.price.toFixed(2)} · {item.weight}
                    </div>
                    <div className="cart-line-controls">
                      <div className="stepper">
                        <button
                          type="button"
                          onClick={() => onDecrement(item.id)}
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          −
                        </button>
                        <span className="stepper-qty" aria-live="polite">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => onIncrement(item.id)}
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="remove-btn"
                        onClick={() => onRemove(item.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <div className="cart-line-total">${(item.price * item.qty).toFixed(2)}</div>
                </div>
              ))}
            </div>
            <div className="drawer-footer">
              <div className="total-row">
                <span className="total-label">Subtotal ({itemCount} item{itemCount === 1 ? '' : 's'})</span>
                <span className="total-value" aria-live="polite">${total.toFixed(2)}</span>
              </div>
              <button type="button" className="checkout-btn" onClick={() => setView('checkout')}>
                Checkout
              </button>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
