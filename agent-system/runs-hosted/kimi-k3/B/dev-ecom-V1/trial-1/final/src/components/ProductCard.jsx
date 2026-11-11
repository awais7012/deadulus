import React from 'react';

const ProductCard = ({ product, onAddToCart }) => {
  const getRoastIcon = (roast) => {
    switch(roast) {
      case 'light': return '☀️';
      case 'medium': return '⛅';
      case 'dark': return '🌑';
      default: return '☕';
    }
  };

  return (
    <article className="product-card">
      <div className="product-image" role="img" aria-label={product.name}>
        {product.image}
      </div>
      <div className="product-info">
        <div className="product-header">
          <h3 className="product-name">{product.name}</h3>
          <span className="product-price">${product.price.toFixed(2)}</span>
        </div>
        <div className="product-meta">
          <span className={`roast-badge roast-${product.roast}`}>
            {getRoastIcon(product.roast)} {product.roast}
          </span>
          <span className="product-weight">⚖️ {product.weight}</span>
        </div>
        <button 
          className="add-to-cart-btn"
          onClick={() => onAddToCart(product)}
        >
          <span>Add to Cart</span>
          <span>+</span>
        </button>
      </div>
    </article>
  );
};

export default ProductCard;
