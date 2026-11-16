// Daedalus 2.0 — commerce components (PROTECTED).
//
// ProductCard, ProductGrid, PriceDisplay, QuantitySelector, CartItem, ProductGallery.
//
// Money is never formatted by hand in a generated app: `formatPrice` is the single formatter, it is
// deterministic, and it can never print `NaN` or `undefined`. That removes the "price shows NaN"
// signature from the error catalog at the source.

import React from 'react'
import { Icon } from './icons.jsx'

function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

/**
 * Format a price for display.
 *
 * @param {number|string} value
 * @param {string} [currency='$']
 * @param {string} [locale='en-US']
 * @returns {string} always a valid string; a non-finite value renders as the zero price
 */
export function formatPrice(value, currency = '$', locale = 'en-US') {
  const n = typeof value === 'number' ? value : Number(String(value ?? '').replace(/[^0-9.-]/g, ''))
  const safe = Number.isFinite(n) ? n : 0
  const body = safe.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${currency}${body}`
}

/**
 * PriceDisplay — money with an optional original (struck-through) price and label.
 *
 * @param {number} props.value
 * @param {number} [props.compareAt]  original price; the discount badge appears when it is higher
 */
export function PriceDisplay({ value, compareAt, currency = '$', size = 'md', label, className = '' }) {
  const hasCompare = typeof compareAt === 'number' && Number.isFinite(compareAt) && compareAt > value
  const pct = hasCompare ? Math.round(((compareAt - value) / compareAt) * 100) : null
  return (
    <span className={cx('dd-inline', 'dd-price', className)} style={{ gap: 'var(--space-2)' }}>
      <span style={{ fontSize: size === 'lg' ? 'var(--fs-xl)' : size === 'sm' ? 'var(--fs-sm)' : 'var(--fs-md)' }}>
        {formatPrice(value, currency)}
      </span>
      {hasCompare ? <span className="dd-price-original dd-text-sm">{formatPrice(compareAt, currency)}</span> : null}
      {pct ? <span className="dd-badge dd-badge-destructive">-{pct}%</span> : null}
      {label ? <span className="dd-hint">{label}</span> : null}
    </span>
  )
}

/**
 * ProductCard — the catalogue unit.
 *
 * @param {{id: string|number, name: string, price: number, compareAt?: number, category?: string, emoji?: string, hue?: number, stock?: number}} props.product
 * @param {Function} [props.onAdd]
 * @param {Function} [props.onView]
 * @param {React.ReactNode} [props.action]  replaces the default "Add to cart" button
 */
export function ProductCard({ product, onAdd, onView, action, currency = '$', className = '' }) {
  if (!product || typeof product !== 'object') return null
  const { name, price, compareAt, category, emoji = '◆', hue = 220, stock } = product
  const outOfStock = typeof stock === 'number' && stock <= 0
  return (
    <article className={cx('dd-product', className)}>
      <div
        className="dd-product__media"
        style={{ background: `linear-gradient(135deg, hsl(${hue} 65% 62%), hsl(${(hue + 42) % 360} 60% 42%))`, color: '#fff' }}
        role="img"
        aria-label={name ? `${name} image` : 'Product image'}
      >
        <span aria-hidden="true">{emoji}</span>
      </div>
      <div className="dd-product__body">
        {category ? <span className="dd-product__meta">{String(category)}</span> : null}
        <h3 className="dd-product__name">{String(name ?? 'Unnamed product')}</h3>
        {typeof stock === 'number' ? (
          <span className="dd-product__meta">{outOfStock ? 'Out of stock' : `${stock} in stock`}</span>
        ) : null}
        <div className="dd-product__footer">
          <PriceDisplay value={price} compareAt={compareAt} currency={currency} />
          {action !== undefined ? action : (
            <button
              type="button"
              className="dd-btn dd-btn-primary dd-btn-sm"
              disabled={outOfStock}
              onClick={() => onAdd && onAdd(product)}
            >
              <Icon name="cart" size={14} />
              {outOfStock ? 'Unavailable' : 'Add'}
            </button>
          )}
        </div>
        {onView ? (
          <button type="button" className="dd-btn dd-btn-ghost dd-btn-sm" onClick={() => onView(product)} style={{ alignSelf: 'flex-start' }}>
            View details
          </button>
        ) : null}
      </div>
    </article>
  )
}

/**
 * ProductGrid — responsive catalogue grid with an empty state.
 *
 * @param {Array<object>} props.products
 */
export function ProductGrid({ products = [], onAdd, onView, emptyState, className = '' }) {
  const list = Array.isArray(products) ? products : []
  if (!list.length) {
    return emptyState || (
      <div className="dd-empty">
        <span className="dd-empty__icon"><Icon name="package" size={22} /></span>
        <p className="dd-empty__title">No products match your filters</p>
        <p className="dd-hint">Try clearing the search box or choosing a different category.</p>
      </div>
    )
  }
  return (
    <div className={cx('dd-grid-products', className)}>
      {list.map((p, i) => (
        <ProductCard key={p && p.id !== undefined ? p.id : i} product={p} onAdd={onAdd} onView={onView} />
      ))}
    </div>
  )
}

/**
 * QuantitySelector — clamped stepper.
 *
 * @param {number} props.value
 * @param {number} [props.min=1]
 * @param {number} [props.max=99]
 * @param {Function} props.onChange
 */
export function QuantitySelector({ value = 1, min = 1, max = 99, onChange, label = 'Quantity', size = 'md' }) {
  const v = Number.isFinite(value) ? value : min
  const set = (next) => {
    const clamped = Math.max(min, Math.min(max, next))
    if (typeof onChange === 'function') onChange(clamped)
  }
  return (
    <div className="dd-qty" role="group" aria-label={label} style={size === 'sm' ? { height: '2rem' } : undefined}>
      <button type="button" className="dd-qty__btn" aria-label={`Decrease ${label.toLowerCase()}`} disabled={v <= min} onClick={() => set(v - 1)}>
        <Icon name="minus" size={14} />
      </button>
      <span className="dd-qty__value" aria-live="polite">{v}</span>
      <button type="button" className="dd-qty__btn" aria-label={`Increase ${label.toLowerCase()}`} disabled={v >= max} onClick={() => set(v + 1)}>
        <Icon name="plus" size={14} />
      </button>
    </div>
  )
}

/**
 * CartItem — one line of a cart.
 *
 * @param {{id: string|number, name: string, price: number, emoji?: string, hue?: number, quantity: number}} props.item
 * @param {Function} [props.onQuantity]
 * @param {Function} [props.onRemove]
 */
export function CartItem({ item, onQuantity, onRemove, currency = '$' }) {
  if (!item || typeof item !== 'object') return null
  const qty = Number.isFinite(item.quantity) ? item.quantity : 1
  const line = (Number.isFinite(item.price) ? item.price : 0) * qty
  return (
    <div className="dd-cart-item">
      <span className="dd-cart-item__media" aria-hidden="true">{item.emoji || '◆'}</span>
      <div className="dd-grow">
        <div style={{ fontWeight: 600 }}>{String(item.name ?? 'Item')}</div>
        <div className="dd-hint">{formatPrice(item.price, currency)} each</div>
      </div>
      <QuantitySelector value={qty} min={1} size="sm" onChange={(n) => onQuantity && onQuantity(item, n)} label={`Quantity for ${item.name ?? 'item'}`} />
      <span className="dd-price" style={{ minWidth: '4.5rem', textAlign: 'right' }}>{formatPrice(line, currency)}</span>
      {onRemove ? (
        <button type="button" className="dd-icon-btn" aria-label={`Remove ${item.name ?? 'item'} from cart`} onClick={() => onRemove(item)}>
          <Icon name="trash" size={16} />
        </button>
      ) : null}
    </div>
  )
}

/**
 * ProductGallery — emoji/gradient thumbs with a keyboard-operable selected state.
 *
 * @param {Array<{emoji?: string, hue?: number, label?: string}>} props.items
 */
export function ProductGallery({ items = [], value = 0, onChange, className = '' }) {
  const list = Array.isArray(items) && items.length ? items : [{ emoji: '◆', hue: 220, label: 'Default' }]
  const active = Math.min(Math.max(0, value), list.length - 1)
  return (
    <div className={cx('dd-gallery', className)} role="group" aria-label="Product images">
      {list.map((item, i) => (
        <button
          key={i}
          type="button"
          className="dd-gallery__thumb"
          aria-pressed={i === active}
          aria-label={item.label || `Image ${i + 1}`}
          onClick={() => onChange && onChange(i)}
          style={{ background: `linear-gradient(135deg, hsl(${item.hue ?? 220} 65% 62%), hsl(${((item.hue ?? 220) + 42) % 360} 60% 42%))` }}
        >
          <span aria-hidden="true">{item.emoji || '◆'}</span>
        </button>
      ))}
    </div>
  )
}
