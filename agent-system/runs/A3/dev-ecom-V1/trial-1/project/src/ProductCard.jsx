import React from 'react';

const ProductCard = ({ product, addToCart }) => {
  return (
    <div className="product-card">
      <div className="product-image">{product.image}</div>
      <div className="product-name">{product.name}</div>
      <div className="product-details">{product.roastLevel} roast, {product.weight}</div>
      <div className="product-price">${product.price.toFixed(2)}</div>
      <button onClick={() => addToCart(product.id)}>Add to Cart</button>
    </div>
  );
};

export default ProductCard;
