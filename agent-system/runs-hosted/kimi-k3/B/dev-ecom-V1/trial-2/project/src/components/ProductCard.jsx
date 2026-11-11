import { useState } from 'react';

const ROAST_LABELS = { light: 'Light Roast', medium: 'Medium Roast', dark: 'Dark Roast' };

export default function ProductCard({ product, index, onAddToCart }) {
  const [added, setAdded] = useState(false);

  const handleAdd = () => {
    onAddToCart(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  return (
    <article className="card" style={{ animationDelay: `${index * 60}ms` }}>
      <div className={`card-image roast-bg-${product.roast}`}>
        <span className="card-image-icon">☕</span>
        <span className={`roast-badge roast-${product.roast}`}>
          {ROAST_LABELS[product.roast]}
        </span>
        <span className="weight-badge">{product.weight}</span>
      </div>

      <div className="card-body">
        <div className="card-top">
          <h3 className="card-name">{product.name}</h3>
          <p className="card-origin">{product.origin}</p>
        </div>

        <p className="card-notes">{product.notes}</p>

        <div className="card-footer">
          <span className="card-price">${product.price.toFixed(2)}</span>
          <button
            className={`add-button ${added ? 'add-button-added' : ''}`}
            onClick={handleAdd}
          >
            {added ? '✓ Added' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </article>
  );
}
