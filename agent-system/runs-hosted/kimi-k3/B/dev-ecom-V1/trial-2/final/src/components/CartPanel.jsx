import { useEffect } from 'react';

export default function CartPanel({
  isOpen,
  cart,
  total,
  onClose,
  onIncrease,
  onDecrease,
  onRemove,
  onClear,
}) {
  // Close on Escape key
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKey);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  return (
    <>
      <div
        className={`overlay ${isOpen ? 'overlay-visible' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`cart-panel ${isOpen ? 'cart-panel-open' : ''}`}
        aria-label="Shopping cart"
        aria-hidden={!isOpen}
      >
        <div className="cart-header">
          <h2>
            Your Cart
            {cart.length > 0 && <span className="cart-header-count">{cart.length} item{cart.length !== 1 ? 's' : ''}</span>}
          </h2>
          <button className="cart-close" onClick={onClose} aria-label="Close cart">
            ✕
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="cart-empty">
            <span className="cart-empty-icon">🛒</span>
            <p className="cart-empty-title">Your cart is empty</p>
            <p className="cart-empty-sub">Add some freshly roasted beans to get started.</p>
            <button className="cart-empty-button" onClick={onClose}>
              Browse Coffee
            </button>
          </div>
        ) : (
          <>
            <ul className="cart-items">
              {cart.map((item) => (
                <li key={item.id} className="cart-item">
                  <div className={`cart-item-thumb roast-bg-${item.roast}`}>☕</div>

                  <div className="cart-item-info">
                    <p className="cart-item-name">{item.name}</p>
                    <p className="cart-item-meta">
                      {item.weight} · ${item.price.toFixed(2)}
                    </p>

                    <div className="cart-item-controls">
                      <div className="qty-stepper">
                        <button
                          onClick={() => onDecrease(item.id)}
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          −
                        </button>
                        <span className="qty-value">{item.qty}</span>
                        <button
                          onClick={() => onIncrease(item.id)}
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          +
                        </button>
                      </div>
                      <button
                        className="remove-button"
                        onClick={() => onRemove(item.id)}
                        aria-label={`Remove ${item.name} from cart`}
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <span className="cart-item-total">
                    ${(item.price * item.qty).toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="cart-footer">
              <button className="clear-button" onClick={onClear}>
                Clear cart
              </button>
              <div className="cart-total-row">
                <span>Subtotal</span>
                <span className="cart-total">${total.toFixed(2)}</span>
              </div>
              <p className="cart-shipping-note">
                Free shipping on orders over $40 · Roasted to order
              </p>
              <button className="checkout-button">
                Checkout · ${total.toFixed(2)}
              </button>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
