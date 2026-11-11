import { useEffect, useState } from 'react';
import { products } from '../data';
import CheckoutForm from './CheckoutForm';

export default function CartDrawer({ isOpen, onClose, cart, dispatch }) {
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setIsCheckingOut(false);
      setOrderPlaced(false);
    }
  }, [isOpen]);

  const cartItems = cart.map(item => {
    const product = products.find(p => p.id === item.id);
    return { ...item, product };
  }).filter(item => item.product);

  const subtotal = cartItems.reduce(
    (sum, item) => sum + (item.product.price * item.qty),
    0
  );

  const handlePlaceOrder = () => {
    setOrderPlaced(true);
    dispatch({ type: 'clear' });
  };

  if (!isOpen) return null;

  return (
    <div className="cart-overlay" onClick={onClose}>
      <aside
        className="cart-drawer"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
      >
        <div className="cart-header">
          <h2>Your Cart</h2>
          <button
            className="close-button"
            onClick={onClose}
            aria-label="Close cart"
          >
            ✕
          </button>
        </div>

        {orderPlaced ? (
          <div className="order-success">
            <span className="success-icon">✓</span>
            <h3>Thank You!</h3>
            <p>Your order has been placed successfully. We'll send you a confirmation email shortly.</p>
            <button className="btn btn-primary" onClick={onClose}>
              Continue Shopping
            </button>
          </div>
        ) : isCheckingOut ? (
          <CheckoutForm
            subtotal={subtotal}
            onPlaceOrder={handlePlaceOrder}
            onBack={() => setIsCheckingOut(false)}
          />
        ) : cartItems.length === 0 ? (
          <div className="cart-empty">
            <span className="empty-icon">🛒</span>
            <p>Your cart is empty</p>
            <p className="empty-subtitle">Add some delicious coffee to get started!</p>
            <button className="btn btn-primary" onClick={onClose}>
              Browse Coffees
            </button>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {cartItems.map(item => (
                <div key={item.id} className="cart-item">
                  <div
                    className="cart-item-visual"
                    style={{
                      background: `linear-gradient(135deg, ${item.product.gradient[0]}, ${item.product.gradient[1]})`
                    }}
                  >
                    <span role="img" aria-hidden="true">{item.product.emoji}</span>
                  </div>
                  <div className="cart-item-details">
                    <h4 className="cart-item-name">{item.product.name}</h4>
                    <p className="cart-item-price">${item.product.price.toFixed(2)} each</p>
                    <div className="quantity-controls">
                      <button
                        className="qty-btn"
                        onClick={() => dispatch({ type: 'decrement', id: item.id })}
                        disabled={item.qty <= 1}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span className="qty-value">{item.qty}</span>
                      <button
                        className="qty-btn"
                        onClick={() => dispatch({ type: 'increment', id: item.id })}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="cart-item-actions">
                    <span className="line-total">
                      ${(item.product.price * item.qty).toFixed(2)}
                    </span>
                    <button
                      className="remove-btn"
                      onClick={() => dispatch({ type: 'remove', id: item.id })}
                      aria-label={`Remove ${item.product.name} from cart`}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="cart-footer">
              <div className="subtotal-row">
                <span>Subtotal</span>
                <span className="subtotal-amount">${subtotal.toFixed(2)}</span>
              </div>
              <button
                className="btn btn-primary checkout-btn"
                onClick={() => setIsCheckingOut(true)}
              >
                Checkout
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
