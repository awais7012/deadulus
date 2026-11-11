export default function ProductCard({ product, onAdd, inCartQty }) {
  const [from, to] = product.gradient;
  return (
    <article className="card">
      <div
        className="card__visual"
        style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}
        aria-hidden="true"
      >
        <span className="card__emoji">{product.emoji}</span>
        <span className={`badge badge--${product.roast}`}>{product.roast}</span>
      </div>
      <div className="card__body">
        <h3 className="card__name">{product.name}</h3>
        <p className="card__notes">{product.notes}</p>
        <dl className="card__meta">
          <div>
            <dt>Roast</dt>
            <dd style={{ textTransform: 'capitalize' }}>{product.roast}</dd>
          </div>
          <div>
            <dt>Weight</dt>
            <dd>{product.weight}</dd>
          </div>
        </dl>
        <div className="card__footer">
          <span className="card__price">${product.price.toFixed(2)}</span>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => onAdd(product.id)}
          >
            Add to cart
            {inCartQty > 0 && <span className="btn__pill">{inCartQty}</span>}
          </button>
        </div>
      </div>
    </article>
  );
}
