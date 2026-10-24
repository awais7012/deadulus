import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import './App.css'

/* ---------- Data ---------- */
// Prices are stored in cents to avoid floating point errors.
const PRODUCTS = [
  { id: 1, name: 'Wireless Headphones', price: 12900, category: 'Audio', emoji: '🎧', hue: 260, rating: 4.8, tag: 'Bestseller' },
  { id: 2, name: 'Smart Watch', price: 19900, category: 'Wearables', emoji: '⌚', hue: 200, rating: 4.6 },
  { id: 3, name: 'Mechanical Keyboard', price: 8999, category: 'Accessories', emoji: '⌨️', hue: 30, rating: 4.7, tag: 'New' },
  { id: 4, name: 'Portable Speaker', price: 5950, category: 'Audio', emoji: '🔊', hue: 340, rating: 4.4 },
  { id: 5, name: 'Fitness Tracker', price: 4999, category: 'Wearables', emoji: '🏃', hue: 150, rating: 4.3, tag: 'Sale' },
  { id: 6, name: 'Wireless Mouse', price: 3499, category: 'Accessories', emoji: '🖱️', hue: 220, rating: 4.5 },
  { id: 7, name: 'LED Desk Lamp', price: 4200, category: 'Home', emoji: '💡', hue: 45, rating: 4.6 },
  { id: 8, name: 'Ceramic Planter', price: 2400, category: 'Home', emoji: '🪴', hue: 110, rating: 4.9, tag: 'New' },
]

const PRODUCT_BY_ID = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]))
const CATEGORIES = ['All', ...new Set(PRODUCTS.map((p) => p.category))]
const MAX_QTY = 10
const FREE_SHIPPING_THRESHOLD = 7500
const SHIPPING_FEE = 599
const STORAGE_KEY = 'storefront-cart-v1'

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const money = (cents) => currency.format(cents / 100)

/* ---------- Cart state ---------- */
function cartReducer(state, action) {
  switch (action.type) {
    case 'add': {
      const existing = state.find((i) => i.id === action.id)
      if (existing) {
        return state.map((i) =>
          i.id === action.id ? { ...i, qty: Math.min(i.qty + 1, MAX_QTY) } : i
        )
      }
      return [...state, { id: action.id, qty: 1 }]
    }
    case 'decrement':
      return state.flatMap((i) => {
        if (i.id !== action.id) return [i]
        return i.qty > 1 ? [{ ...i, qty: i.qty - 1 }] : []
      })
    case 'remove':
      return state.filter((i) => i.id !== action.id)
    case 'restore': {
      if (state.some((i) => i.id === action.item.id)) return state
      const next = [...state]
      next.splice(Math.min(action.index, next.length), 0, action.item)
      return next
    }
    case 'replace':
      return action.items
    case 'clear':
      return []
    default:
      return state
  }
}

function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (!Array.isArray(raw)) return []
    return raw.filter(
      (i) => PRODUCT_BY_ID[i?.id] && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= MAX_QTY
    )
  } catch {
    return []
  }
}

/* ---------- Icons ---------- */
const CartIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="21" r="1" />
    <circle cx="20" cy="21" r="1" />
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
  </svg>
)

const TrashIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </svg>
)

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
)

/* ---------- Components ---------- */
function QuantityStepper({ qty, onIncrement, onDecrement, label }) {
  return (
    <div className="stepper" role="group" aria-label={`Quantity for ${label}`}>
      <button
        type="button"
        className="stepper__btn"
        onClick={onDecrement}
        aria-label={qty === 1 ? `Remove ${label}` : `Decrease ${label} quantity`}
      >
        {qty === 1 ? <TrashIcon /> : '−'}
      </button>
      <span className="stepper__value" aria-live="polite">{qty}</span>
      <button
        type="button"
        className="stepper__btn"
        onClick={onIncrement}
        disabled={qty >= MAX_QTY}
        aria-label={`Increase ${label} quantity`}
        title={qty >= MAX_QTY ? `Maximum ${MAX_QTY} per item` : undefined}
      >
        +
      </button>
    </div>
  )
}

function ProductImage({ product, size = 'lg' }) {
  return (
    <div
      className={`product-image product-image--${size}`}
      style={{ '--hue': product.hue }}
      role="img"
      aria-label={`${product.name} image placeholder`}
    >
      <span className="product-image__emoji">{product.emoji}</span>
    </div>
  )
}

function ProductCard({ product, qty, onAdd, onDecrement }) {
  return (
    <article className="card">
      <div className="card__media">
        <ProductImage product={product} />
        {product.tag && (
          <span className={`card__tag card__tag--${product.tag.toLowerCase()}`}>{product.tag}</span>
        )}
      </div>
      <div className="card__body">
        <span className="card__category">{product.category}</span>
        <h3 className="card__title">{product.name}</h3>
        <div className="card__rating" aria-label={`Rated ${product.rating} out of 5`}>
          <span className="stars" style={{ '--rating': product.rating }} aria-hidden="true" />
          <span>{product.rating.toFixed(1)}</span>
        </div>
        <div className="card__footer">
          <span className="card__price">{money(product.price)}</span>
          {qty > 0 ? (
            <QuantityStepper
              qty={qty}
              label={product.name}
              onIncrement={() => onAdd(product)}
              onDecrement={() => onDecrement(product)}
            />
          ) : (
            <button type="button" className="btn btn--primary btn--sm" onClick={() => onAdd(product)}>
              Add to cart
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

function CartItem({ item, onIncrement, onDecrement, onRemove }) {
  const { product, qty } = item
  return (
    <li className="cart-item">
      <ProductImage product={product} size="sm" />
      <div className="cart-item__info">
        <div className="cart-item__top">
          <h4 className="cart-item__name">{product.name}</h4>
          <button
            type="button"
            className="icon-btn icon-btn--danger"
            onClick={onRemove}
            aria-label={`Remove ${product.name} from cart`}
            title="Remove"
          >
            <TrashIcon />
          </button>
        </div>
        <span className="cart-item__unit">{money(product.price)} each</span>
        <div className="cart-item__bottom">
          <QuantityStepper
            qty={qty}
            label={product.name}
            onIncrement={onIncrement}
            onDecrement={onDecrement}
          />
          <span className="cart-item__line">{money(product.price * qty)}</span>
        </div>
      </div>
    </li>
  )
}

function CartDrawer({
  open, onClose, items, itemCount, subtotal, shipping, total,
  onIncrement, onDecrement, onRemove, onClear, onCheckout, orderPlaced,
}) {
  const closeRef = useRef(null)

  useEffect(() => {
    if (open) closeRef.current?.focus()
  }, [open])

  const remainingForFree = Math.max(FREE_SHIPPING_THRESHOLD - subtotal, 0)
  const progress = Math.min((subtotal / FREE_SHIPPING_THRESHOLD) * 100, 100)

  return (
    <>
      <div className={`overlay ${open ? 'is-open' : ''}`} onClick={onClose} aria-hidden="true" />
      <aside
        className={`drawer ${open ? 'is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        aria-hidden={!open}
      >
        <header className="drawer__header">
          <h2 id="cart-title">
            Your cart {itemCount > 0 && <span className="drawer__count">{itemCount}</span>}
          </h2>
          <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="Close cart">
            <CloseIcon />
          </button>
        </header>

        {orderPlaced ? (
          <div className="drawer__empty">
            <div className="drawer__empty-icon success">✓</div>
            <h3>Order placed!</h3>
            <p>Thanks for shopping with us. A confirmation is on its way to your inbox.</p>
            <button type="button" className="btn btn--primary" onClick={onClose}>
              Continue shopping
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="drawer__empty">
            <div className="drawer__empty-icon"><CartIcon /></div>
            <h3>Your cart is empty</h3>
            <p>Looks like you haven't added anything yet.</p>
            <button type="button" className="btn btn--primary" onClick={onClose}>
              Start shopping
            </button>
          </div>
        ) : (
          <>
            <div className="shipping-progress">
              <p>
                {remainingForFree > 0 ? (
                  <>Add <strong>{money(remainingForFree)}</strong> more for <strong>free shipping</strong></>
                ) : (
                  <>🎉 You've unlocked <strong>free shipping!</strong></>
                )}
              </p>
              <div className="progress" aria-hidden="true">
                <div className="progress__bar" style={{ width: `${progress}%` }} />
              </div>
            </div>

            <ul className="drawer__items">
              {items.map((item) => (
                <CartItem
                  key={item.id}
                  item={item}
                  onIncrement={() => onIncrement(item.product)}
                  onDecrement={() => onDecrement(item.product)}
                  onRemove={() => onRemove(item.product)}
                />
              ))}
            </ul>

            <footer className="drawer__footer">
              <div className="summary">
                <div className="summary__row">
                  <span>Subtotal</span>
                  <span>{money(subtotal)}</span>
                </div>
                <div className="summary__row">
                  <span>Shipping</span>
                  <span>{shipping === 0 ? <span className="free">Free</span> : money(shipping)}</span>
                </div>
                <div className="summary__row summary__row--total">
                  <span>Total</span>
                  <span>{money(total)}</span>
                </div>
              </div>
              <button type="button" className="btn btn--primary btn--block btn--lg" onClick={onCheckout}>
                Checkout · {money(total)}
              </button>
              <button type="button" className="btn btn--ghost btn--block" onClick={onClear}>
                Clear cart
              </button>
            </footer>
          </>
        )}
      </aside>
    </>
  )
}

function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(onDismiss, toast.action ? 4000 : 2200)
    return () => clearTimeout(t)
  }, [toast, onDismiss])

  return (
    <div className="toast-region" aria-live="polite">
      {toast && (
        <div key={toast.id} className="toast">
          <span>{toast.message}</span>
          {toast.action && (
            <button type="button" className="toast__action" onClick={toast.action.onClick}>
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/* ---------- App ---------- */
export default function App() {
  const [cart, dispatch] = useReducer(cartReducer, undefined, loadCart)
  const [isCartOpen, setCartOpen] = useState(false)
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState('featured')
  const [toast, setToast] = useState(null)
  const [orderPlaced, setOrderPlaced] = useState(false)

  // Persist cart
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
  }, [cart])

  const closeCart = useCallback(() => {
    setCartOpen(false)
    // Reset the success screen after the slide-out animation finishes
    setTimeout(() => setOrderPlaced(false), 300)
  }, [])

  // Escape key + scroll lock while drawer is open
  useEffect(() => {
    if (!isCartOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') closeCart()
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [isCartOpen, closeCart])

  const qtyById = useMemo(() => Object.fromEntries(cart.map((i) => [i.id, i.qty])), [cart])

  const cartItems = useMemo(
    () => cart.map((i) => ({ ...i, product: PRODUCT_BY_ID[i.id] })).filter((i) => i.product),
    [cart]
  )

  const itemCount = cartItems.reduce((sum, i) => sum + i.qty, 0)
  const subtotal = cartItems.reduce((sum, i) => sum + i.qty * i.product.price, 0)
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE
  const total = subtotal + shipping

  const visibleProducts = useMemo(() => {
    const list = category === 'All' ? [...PRODUCTS] : PRODUCTS.filter((p) => p.category === category)
    if (sort === 'price-asc') list.sort((a, b) => a.price - b.price)
    if (sort === 'price-desc') list.sort((a, b) => b.price - a.price)
    if (sort === 'rating') list.sort((a, b) => b.rating - a.rating)
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name))
    return list
  }, [category, sort])

  const showToast = (message, action) => setToast({ id: Date.now(), message, action })
  const dismissToast = useCallback(() => setToast(null), [])

  const handleAdd = (product) => {
    const current = qtyById[product.id] || 0
    if (current >= MAX_QTY) {
      showToast(`Max ${MAX_QTY} per item`)
      return
    }
    dispatch({ type: 'add', id: product.id })
    showToast(current === 0 ? `Added ${product.name} to cart` : `${product.name} × ${current + 1}`)
  }

  const handleRemove = (product) => {
    const index = cart.findIndex((i) => i.id === product.id)
    if (index === -1) return
    const item = cart[index]
    dispatch({ type: 'remove', id: product.id })
    showToast(`Removed ${product.name}`, {
      label: 'Undo',
      onClick: () => {
        dispatch({ type: 'restore', item, index })
        setToast(null)
      },
    })
  }

  const handleDecrement = (product) => {
    if ((qtyById[product.id] || 0) <= 1) handleRemove(product)
    else dispatch({ type: 'decrement', id: product.id })
  }

  const handleClear = () => {
    const snapshot = cart
    dispatch({ type: 'clear' })
    showToast('Cart cleared', {
      label: 'Undo',
      onClick: () => {
        dispatch({ type: 'replace', items: snapshot })
        setToast(null)
      },
    })
  }

  const handleCheckout = () => {
    dispatch({ type: 'clear' })
    setOrderPlaced(true)
    setToast(null)
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header__inner">
          <a href="#" className="logo" onClick={(e) => e.preventDefault()}>
            <span className="logo__mark">◆</span> Nova<span className="logo__accent">Store</span>
          </a>
          <button
            type="button"
            className="cart-btn"
            onClick={() => setCartOpen(true)}
            aria-label={`Open cart, ${itemCount} items`}
          >
            <CartIcon />
            <span className="cart-btn__label">Cart</span>
            {itemCount > 0 && (
              <span key={itemCount} className="badge">{itemCount}</span>
            )}
          </button>
        </div>
      </header>

      <main className="main">
        <section className="hero">
          <h1>Gear that sparks joy.</h1>
          <p>
            Thoughtfully designed tech & home essentials. Free shipping on orders over{' '}
            {money(FREE_SHIPPING_THRESHOLD)}.
          </p>
        </section>

        <div className="toolbar">
          <div className="chips" aria-label="Filter by category">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                className={`chip ${category === c ? 'is-active' : ''}`}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <label className="sort">
            <span>Sort by</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
              <option value="name">Name A–Z</option>
            </select>
          </label>
        </div>

        <p className="result-count">
          {visibleProducts.length} {visibleProducts.length === 1 ? 'product' : 'products'}
        </p>

        <section className="grid" aria-label="Products">
          {visibleProducts.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              qty={qtyById[p.id] || 0}
              onAdd={handleAdd}
              onDecrement={handleDecrement}
            />
          ))}
        </section>
      </main>

      <footer className="site-footer">© {new Date().getFullYear()} NovaStore · Demo storefront</footer>

      {itemCount > 0 && !isCartOpen && (
        <button type="button" className="mobile-cart-bar" onClick={() => setCartOpen(true)}>
          <span>View cart ({itemCount})</span>
          <strong>{money(total)}</strong>
        </button>
      )}

      <CartDrawer
        open={isCartOpen}
        onClose={closeCart}
        items={cartItems}
        itemCount={itemCount}
        subtotal={subtotal}
        shipping={shipping}
        total={total}
        onIncrement={handleAdd}
        onDecrement={handleDecrement}
        onRemove={handleRemove}
        onClear={handleClear}
        onCheckout={handleCheckout}
        orderPlaced={orderPlaced}
      />

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  )
}
