export default function ProductCard({ product, onAddToCart }) {
  const roastColors = {
    light: 'roast-light',
    medium: 'roast-medium',
    dark: 'roast-dark'
  };

  return (
    <article className="product-card">
      <div
        className="product-visual"
        style={{
          background: `linear-gradient(135deg, ${product.gradient[0]}, ${product.gradient[1]})`
        }}
      >
        <span className="product-emoji" role="img" aria-hidden="true">
          {product.emoji}
        </span>
      </div>
      <div className="product-info">
        <span className={`roast-badge ${roastColors[product.roast]}`}>
          {product.roast}
        </span>
        <h3 className="product-name">{product.name}</h3>
        <p className="product-detail">{product.detail}</p>
        <div className="product-meta">
          <span className="product-weight">{product.weight}</span>
          <span className="product-price">${product.price.toFixed(2)}</span>
        </div>
        <button
          className="btn btn-primary add-to-cart"
          onClick={() => onAddToCart(product.id)}
        >
          Add to Cart
        </button>
      </div>
    </article>
  );
}
