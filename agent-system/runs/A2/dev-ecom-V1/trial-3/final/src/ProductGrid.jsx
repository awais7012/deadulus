import React from 'react';
import { products } from '../data';

const ProductGrid = ({ products, addToCart }) => {
  return (
    <div className="product-grid">
      {products.map(product => (
        <div key={product.id} className="product-card">
          <img src={`/src/images/${product.image}`} alt={product.name} />
          <div className="name">{product.name}</div>
          <div className="detail">{product.roastLevel} roast, {product.weight}</div>
          <div className="price">${product.price.toFixed(2)}</div>
          <button onClick={() => addToCart(product.id)}>Add to Cart</button>
        </div>
      ))}
    </div>
  );
};

export default ProductGrid;
