import { useState } from 'react';

function ProductCard({ product, onAddToCart }) {
  const [selectedSize, setSelectedSize] = useState(null);
  const [error, setError] = useState(false);
  const [added, setAdded] = useState(false);

  const handleAdd = () => {
    if (!selectedSize) {
      setError(true);
      setTimeout(() => setError(false), 1500);
      return;
    }
    onAddToCart(product, selectedSize);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  return (
    <article className="product-card">
      <div className="product-image-wrap">
        <img
          src={product.image}
          alt={product.name}
          className="product-image"
          loading="lazy"
        />
        <span className="product-brand-tag">{product.brand}</span>
      </div>

      <div className="product-info">
        <h3 className="product-name">{product.name}</h3>
        <p className="product-price">${product.price.toFixed(2)}</p>

        <div className="size-section">
          <span className="size-label">Select size</span>
          <div className="size-options">
            {product.sizes.map((size) => (
              <button
                key={size}
                className={`size-btn ${
                  selectedSize === size ? 'size-btn--active' : ''
                }`}
                onClick={() => {
                  setSelectedSize(size);
                  setError(false);
                }}
                aria-pressed={selectedSize === size}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <button
          className={`add-btn ${error ? 'add-btn--error' : ''} ${
            added ? 'add-btn--added' : ''
          }`}
          onClick={handleAdd}
        >
          {added ? '✓ Added' : error ? 'Choose a size' : 'Add to Cart'}
        </button>
      </div>
    </article>
  );
}

export default ProductCard;
