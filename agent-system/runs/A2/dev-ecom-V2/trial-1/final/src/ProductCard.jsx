import React from 'react';
import { useState } from 'react';

const ProductCard = ({ product, addToCart }) => {
  const [selectedSize, setSelectedSize] = useState('');

  const handleSizeChange = (event) => {
    setSelectedSize(event.target.value);
  };

  const handleAddToCart = () => {
    if (selectedSize) {
      addToCart(product.id, selectedSize);
    }
  };

  return (
    <div className="product-card">
      <img src={`./images/${product.image}.png`} alt={product.name} />
      <h3>{product.name}</h3>
      <p>{product.brand}</p>
      <p>${product.price.toFixed(2)}</p>
      <select value={selectedSize} onChange={handleSizeChange}>
        <option value="">Select size</option>
        {product.sizes.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
      <button onClick={handleAddToCart} disabled={!selectedSize}>
        Add to cart
      </button>
    </div>
  );
};

export default ProductCard;
