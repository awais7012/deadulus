function CartLine({ line, onIncrease, onDecrease, onRemove }) {
  const lineTotal = line.price * line.quantity;

  return (
    <li className="cart-line">
      <div className="cart-line-visual" style={{ background: line.accent }} aria-hidden="true">
        <span>{line.imageLabel}</span>
      </div>

      <div className="cart-line-info">
        <p className="cart-line-brand">{line.brand}</p>
        <p className="cart-line-name">{line.name}</p>
        <p className="cart-line-size">Size {line.size}</p>
        <p className="cart-line-unit">${line.price.toFixed(2)} each</p>

        <div className="cart-line-controls">
          <div className="stepper" role="group" aria-label={`Quantity for ${line.name}`}>
            <button
              type="button"
              className="stepper-btn"
              onClick={() => onDecrease(line.productId, line.size)}
              aria-label={`Decrease quantity of ${line.name} size ${line.size}`}
            >
              −
            </button>
            <span className="stepper-value" aria-live="polite">
              {line.quantity}
            </span>
            <button
              type="button"
              className="stepper-btn"
              onClick={() => onIncrease(line.productId, line.size)}
              aria-label={`Increase quantity of ${line.name} size ${line.size}`}
            >
              +
            </button>
          </div>

          <button
            type="button"
            className="remove-btn"
            onClick={() => onRemove(line.productId, line.size)}
            aria-label={`Remove ${line.name} size ${line.size} from cart`}
          >
            Remove
          </button>
        </div>
      </div>

      <p className="cart-line-total">${lineTotal.toFixed(2)}</p>
    </li>
  );
}

export default function CartPanel({
  open,
  lines,
  itemCount,
  subtotal,
  onClose,
  onIncrease,
  onDecrease,
  onRemove,
  onCheckout,
}) {
  return (
    <>
      <div
        className={`cart-overlay${open ? ' cart-overlay--open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`cart-panel${open ? ' cart-panel--open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
      >
        <header className="cart-header">
          <div>
            <h2 className="cart-title">Your cart</h2>
            <p className="cart-subtitle">
              {itemCount === 0
                ? 'No items yet'
                : `${itemCount} item${itemCount === 1 ? '' : 's'}`}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close cart"
          >
            ×
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="cart-empty">
            <div className="cart-empty-icon" aria-hidden="true">
              👟
            </div>
            <p className="cart-empty-title">Your cart is empty</p>
            <p className="cart-empty-text">
              Pick a size on any sneaker and add it to get started.
            </p>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Browse sneakers
            </button>
          </div>
        ) : (
          <>
            <ul className="cart-lines">
              {lines.map((line) => (
                <CartLine
                  key={`${line.productId}-${line.size}`}
                  line={line}
                  onIncrease={onIncrease}
                  onDecrease={onDecrease}
                  onRemove={onRemove}
                />
              ))}
            </ul>

            <footer className="cart-footer">
              <div className="cart-total-row">
                <span>Subtotal</span>
                <span className="cart-total-value">${subtotal.toFixed(2)}</span>
              </div>
              <p className="cart-shipping-note">Shipping calculated at checkout.</p>
              <button type="button" className="btn btn-primary checkout-btn" onClick={onCheckout}>
                Checkout
              </button>
            </footer>
          </>
        )}
      </aside>
    </>
  );
}
