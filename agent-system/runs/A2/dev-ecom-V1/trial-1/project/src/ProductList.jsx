import React from 'react';
import { products } from '../data'; // Ensure the path is correct

const ProductList = ({ addToCart, filter }) => {
  const filteredProducts = products.filter(product => filter === 'all' || product.roast === filter);

  return (
    <div className="product-list">
      {filteredProducts.map(product => (
        <ProductCard key={product.id} product={product} addToCart={addToCart} />
      ))}
    </div>
  );
};

export default ProductList;
