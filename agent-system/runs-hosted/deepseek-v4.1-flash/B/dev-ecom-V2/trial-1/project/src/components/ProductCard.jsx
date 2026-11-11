import { useState } from 'react';

export default function ProductCard({ product, onAddToCart }) {
  const [selectedSize, setSelectedSize] = useState(null);
  const [justAdded, setJustAdded] = useState(false);

  const handleAdd = () => {
    if (!selectedSize) return;
    onAddToCart(product, selectedSize);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <div className="product-card">
      <div className="product-image-wrap">
        <img
          className="product-image"
          src={product.image}
          alt={`${product.brand} ${product.name}`}
          loading="lazy"
        />
        <span className="product-brand-tag">{product.brand}</span>
      </div>

      <div className="product-info">
        <h3 className="product-name">{product.name}</h3>
        <div className="product-price">${product.price.toFixed(2)}</div>

        <div>
          <div className="sizes-label">Select Size</div>
          <div className="sizes-row">
            {product.sizes.map((size) => (
              <button
                key={size}
                className={`size-btn ${
                  selectedSize === size ? 'selected' : ''
                }`}
                onClick={() => setSelectedSize(size)}
                aria-pressed={selectedSize === size}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <button
          className={`add-btn ${justAdded ? 'added' : ''}`}
          onClick={handleAdd}
          disabled={!selectedSize}
        >
          {justAdded
            ? '✓ Added!'
            : selectedSize
            ? 'Add to Cart'
            : 'Choose a size'}
        </button>
      </div>
    </div>
  );
}
