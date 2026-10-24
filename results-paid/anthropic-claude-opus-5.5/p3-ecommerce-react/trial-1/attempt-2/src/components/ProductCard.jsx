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
          <span className="card-category">{product.category}</span>
          <span className="card-rating" title={`${product.rating} out of 5`}>
            <StarIcon width={14} height={14} />
            {product.rating}
            <span className="card-reviews">({product.reviews})</span>
          </span>
        </div>

        <h3 className="card-title">{product.name}</h3>

        <div className="card-footer">
          <span className="card-price">{formatPrice(product.price)}</span>
          {inCart ? (
            <QuantityStepper
              qty={qty}
              max={maxQty}
              label={product.name}
              onIncrement={onIncrement}
              onDecrement={onDecrement}
            />
          ) : (
            <button type="button" className="btn btn-primary btn-add" onClick={onAdd}>
              <CartIcon width={16} height={16} />
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
