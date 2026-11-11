import { useEffect, useRef, useState } from 'react';

export default function ProductCard({ product, onAdd }) {
  const [justAdded, setJustAdded] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handleAdd = () => {
    onAdd(product.id);
    setJustAdded(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setJustAdded(false), 900);
  };

  return (
    <article className="card">
      <div className="card-visual" style={{ background: product.gradient }} aria-hidden="true">
        <span>{product.emoji}</span>
        <span className="roast-badge">{product.roast} roast</span>
      </div>
      <div className="card-body">
        <h3 className="card-name">{product.name}</h3>
        <p className="card-origin">{product.origin}</p>
        <p className="card-notes">{product.notes}</p>
        <div className="card-meta">
          <span className="card-weight">{product.weight} whole bean</span>
          <span className="card-price">${product.price.toFixed(2)}</span>
        </div>
        <button
          type="button"
          className={`add-btn${justAdded ? ' added' : ''}`}
          onClick={handleAdd}
        >
          {justAdded ? 'Added ✓' : 'Add to cart'}
        </button>
      </div>
    </article>
  );
}
