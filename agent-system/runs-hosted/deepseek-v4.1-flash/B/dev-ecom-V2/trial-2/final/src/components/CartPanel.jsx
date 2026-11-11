function CartPanel({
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
        className={`cart-overlay ${isOpen ? 'cart-overlay--visible' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`cart-panel ${isOpen ? 'cart-panel--open' : ''}`}
        aria-label="Shopping cart"
      >
        <div className="cart-header">
          <h2>
            Your Cart{' '}
            {totalItems > 0 && (
              <span className="cart-header-count">({totalItems})</span>
            )}
          </h2>
          <button
            className="cart-close"
            onClick={onClose}
            aria-label="Close cart"
          >
            ✕
          </button>
        </div>

        <div className="cart-body">
          {cart.length === 0 ? (
            <div className="cart-empty">
              <div className="cart-empty-icon">🛒</div>
              <p>Your cart is empty</p>
              <span>Add some sneakers to get started</span>
            </div>
          ) : (
            <ul className="cart-list">
              {cart.map((item) => (
                <li
                  key={`${item.product.id}-${item.size}`}
                  className="cart-item"
                >
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    className="cart-item-image"
                  />
                  <div className="cart-item-details">
                    <div className="cart-item-top">
                      <div>
                        <h4 className="cart-item-name">{item.product.name}</h4>
                        <p className="cart-item-meta">
                          {item.product.brand} · Size {item.size}
                        </p>
                      </div>
                      <button
                        className="cart-item-remove"
                        onClick={() => onRemove(item.product.id, item.size)}
                        aria-label={`Remove ${item.product.name}`}
                      >
                        ✕
                      </button>
                    </div>
                    <div className="cart-item-bottom">
                      <div className="qty-control">
                        <button
                          className="qty-btn"
                          onClick={() => onDecrease(item.product.id, item.size)}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className="qty-value">{item.quantity}</span>
                        <button
                          className="qty-btn"
                          onClick={() => onIncrease(item.product.id, item.size)}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>
                      <span className="cart-item-price">
                        ${(item.product.price * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="cart-footer">
            <div className="cart-total-row">
              <span>Total</span>
              <span className="cart-total-price">
                ${totalPrice.toFixed(2)}
              </span>
            </div>
            <button className="checkout-btn">Checkout</button>
          </div>
        )}
      </aside>
    </>
  );
}

export default CartPanel;
