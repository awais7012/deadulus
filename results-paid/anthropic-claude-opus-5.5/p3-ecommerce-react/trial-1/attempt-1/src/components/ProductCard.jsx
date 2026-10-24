import { gradientOf } from '../data/products'
import { formatPrice } from '../utils/format'
import { CartIcon, StarIcon } from './Icons'
import QuantityStepper from './QuantityStepper'

export default function ProductCard({ product, qty, maxQty, onAdd, onIncrement, onDecrement }) {
  const inCart = qty > 0

  return (
    <article className={`card ${inCart ? 'card-in-cart' : ''}`}>
      <div
        className="card-media"
        style={{ background: gradientOf(product) }}
        role="img"
        aria-label={`${product.name} image placeholder`}
      >
        <span className="card-emoji" aria-hidden="true">
          {product.emoji}
        </span>
        {product.tag && <span className="card-tag">{product.tag}</span>}
        {inCart && (
          <span className="card-incart" aria-hidden="true">
            {qty} in cart
          </span>
        )}
      </div>

      <div className="card-body">
        <div className="card-meta">
          <span className="card-category">{product