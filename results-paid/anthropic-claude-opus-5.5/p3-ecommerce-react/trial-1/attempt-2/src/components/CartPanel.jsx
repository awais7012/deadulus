import { useEffect, useRef } from 'react'
import { gradientOf } from '../data/products'
import { formatPrice } from '../utils/format'
import { CartIcon, CheckIcon, CloseIcon, TrashIcon, TruckIcon } from './Icons'
import QuantityStepper from './QuantityStepper'

export default function CartPanel({
  open,
  onClose,
  items,
  totals,
  freeShippingThreshold,
  maxQty,
  onIncrement,
  onDecrement,
  onRemove,
  onClear,
  checkoutState,
  onCheckout,
  onContinue,
}) {
  const closeRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => closeRef.current?.focus(), 50)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      clearTimeout(t)
    }
  }, [open, onClose])

  const itemCount = items.reduce((n, i) => n + i.qty, 0)
  const remaining = Math.max(0, freeShippingThreshold - totals.subtotal)
  const progress = Math.min(100, (totals.subtotal / freeShippingThreshold) * 100)
  const processing = checkoutState === 'processing'

  return (
    <>
      <div
        className={`overlay ${open ? 'is-open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`drawer ${open ? 'is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        aria-hidden={!open}
        inert={!open ? '' : undefined}
      >
        <header className="drawer-header">
          <h2 id="cart-title">
            Your cart
            {itemCount > 0 && <span className="drawer-count">{itemCount}</span>}
          </h2>
          <button
            ref={closeRef}
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close cart"
          >
            <CloseIcon />
          </button>
        </header>

        {checkoutState === 'success' ? (
          <div className="drawer-state">
            <div className="state-icon state-success">
              <CheckIcon width={32} height={32} />
            </div>
            <h3>Order placed!</h3>
            <p>Thanks for shopping with us. A confirmation is on its way to your inbox.</p>
            <button type="button" className="btn btn-primary" onClick={onContinue}>
              Continue shopping
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="drawer-state">
            <div className="state-icon">
              <CartIcon width={32} height={32} />
            </div>
            <h3>Your cart is empty</h3>
            <p>Browse the collection and add something you love.</p>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Start shopping
            </button>
          </div>
        ) : (
          <>
            <div className="shipping-meter">
              <div className="shipping-text">
                <TruckIcon width={16} height={16} />
                {remaining > 0 ? (
                  <span>
                    Add <strong>{formatPrice(remaining)}</strong> for free shipping
                  </span>
                ) : (
                  <span>
                    You've unlocked <strong>free shipping</strong> 🎉
                  </span>
                )}
              </div>
              <div className="meter-track">
                <div className="meter-fill" style={{ width: `${progress}%` }} />
              </div>
            </div>

            <ul className="cart-list">
              {items.map(({ product, qty }) => (
                <li key={product.id} className="cart-item">
                  <div
                    className="cart-thumb"
                    style={{ background: gradientOf(product) }}
                    aria-hidden="true"
                  >
                    {product.emoji}
                  </div>
                  <div className="cart-info">
                    <div className="cart-row">
                      <span className="cart-name">{product.name}</span>
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm danger"
                        onClick={() => onRemove(product.id)}
                        aria-label={`Remove ${product.name}`}
                        title="Remove"
                      >
                        <TrashIcon width={15} height={15} />
                      </button>
                    </div>
                    <span className="cart-unit">{formatPrice(product.price)} each</span>
                    <div className="cart-row">
                      <QuantityStepper
                        size="sm"
                        qty={qty}
                        max={maxQty}
                        label={product.name}
                        onIncrement={() => onIncrement(product.id)}
                        onDecrement={() => onDecrement(product.id)}
                      />
                      <span className="cart-line">{formatPrice(product.price * qty)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <footer className="drawer-footer">
              <dl className="summary">
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatPrice(totals.subtotal)}</dd>
                </div>
                <div>
                  <dt>Shipping</dt>
                  <dd>{totals.shipping === 0 ? 'Free' : formatPrice(totals.shipping)}</dd>
                </div>
                <div>
                  <dt>Estimated tax (8%)</dt>
                  <dd>{formatPrice(totals.tax)}</dd>
                </div>
                <div className="summary-total">
                  <dt>Total</dt>
                  <dd aria-live="polite">{formatPrice(totals.total)}</dd>
                </div>
              </dl>
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={onCheckout}
                disabled={processing}
              >
                {processing ? (
                  <>
                    <span className="spinner" aria-hidden="true" /> Processing…
                  </>
                ) : (
                  `Checkout · ${formatPrice(totals.total)}`
                )}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-block"
                onClick={onClear}
                disabled={processing}
              >
                Clear cart
              </button>
            </footer>
          </>
        )}
      </aside>
    </>
  )
}
