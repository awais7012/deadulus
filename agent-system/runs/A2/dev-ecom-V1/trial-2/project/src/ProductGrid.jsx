import React from 'react';
import ProductCard from './ProductCard';
import products from './data.js';

const ProductGrid = ({ onAddToCart }) => {
  return (
    <div className="product-grid">
      {products.map(product => (
        <ProductCard key={product.id} product={product} onAddToCart={onAddToCart} />
      ))}
    </div>
  );
};

export default ProductGrid;
