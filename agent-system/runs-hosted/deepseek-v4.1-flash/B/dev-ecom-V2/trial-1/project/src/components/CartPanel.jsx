export default function CartPanel({
  isOpen,
  onClose,
  cart,
  onIncrease,
  onDecrease,
  onRemove,
  totalPrice,
  totalItems,
}) {
  return (
    <>
      <div
        className={`cart-overlay ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`cart-panel ${isOpen ? 'open' : ''}`}
        aria-label="Shopping cart"
      >
        <div className="cart-header">
          <h2>Your Cart {totalItems > 0 && `(${totalItems})`}</h2>
          <button className="cart-close" onClick={onClose} aria-label="Close cart">
            ×
          </button>
        </div>

        <div className="cart-body">
          {cart.length === 0 ? (
            <div className="cart-empty">
              <div className="cart-empty-icon">🛒</div>
              <p>Your cart is empty</p>
              <small>Add some sneakers to get started</small>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={`${item.id}-${item.size}`}
                className="cart-item"
              >
                <img
                  className="cart-item-image"
                  src={item.image}
                  alt={item.name}
                />
                <div className="cart-item-details">
                  <div className="cart-item-name">{item.name}</div>
                  <div className="cart-item-meta">{item.brand}</div>
                  <span className="cart-item-size">Size {item.size}</span>

                  <div className="cart-item-bottom">
                    <div className="qty-controls">
                      <button
                        className="qty-btn"
                        onClick={() => onDecrease(item.id, item.size)}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span className="qty-value">{item.quantity}</span>
                      <button
                        className="qty-btn"
                        onClick={() => onIncrease(item.id, item.size)}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                    <div className="cart-item-price">
                      ${(item.price * item.quantity).toFixed(2)}
                    </div>
                  </div>

                  <button
                    className="remove-btn"
                    onClick={() => onRemove(item.id, item.size)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="cart-footer">
          <div className="cart-total-row">
            <span className="cart-total-label">Total</span>
            <span className="cart-total-value">${totalPrice.toFixed(2)}</span>
          </div>
          <button className="checkout-btn" disabled={cart.length === 0}>
            Checkout
          </button>
        </div>
      </aside>
    </>
  );
}
