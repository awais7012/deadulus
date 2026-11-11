import { useState } from 'react';

export default function ProductCard({ product, selectedSize, onSelectSize, onAdd, hint }) {
  const [hovered, setHovered] = useState(false);

  const handleAdd = () => {
    onAdd(product.id);
  };

  return (
    <article
      className="product-card"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div
        className="product-visual"
        style={{ background: product.accent }}
        aria-hidden="true"
      >
        <span className="product-visual-label">{product.imageLabel}</span>
      </div>

      <div className="product-body">
        <p className="product-brand">{product.brand}</p>
        <h3 className="product-name">{product.name}</h3>
        <p className="product-price">${product.price.toFixed(2)}</p>

        <div className="size-picker">
          <span className="size-label">Size</span>
          <div className="size-chips" role="group" aria-label={`Sizes for ${product.name}`}>
            {product.sizes.map((size) => {
              const active = selectedSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  className={`size-chip${active ? ' size-chip--active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onSelectSize(product.id, size)}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>

        {hint && (
          <p className="size-hint" role="alert">
            Please choose a size first.
          </p>
        )}

        <button
          type="button"
          className="btn btn-primary add-btn"
          onClick={handleAdd}
          disabled={!selectedSize}
        >
          {selectedSize ? `Add size ${selectedSize} to cart` : 'Select a size'}
        </button>
      </div>
    </article>
  );
}
