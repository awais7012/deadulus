import React, { useState } from 'react';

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
      <img src={`https://via.placeholder.com/240x240?text=${product.image}`} alt={product.name} />
      <h3>{product.name}</h3>
      <p>{product.brand}</p>
      <p>${product.price.toFixed(2)}</p>
      <select value={selectedSize} onChange={handleSizeChange}>
        <option value="">Select Size</option>
        {product.sizes.map(size => (
          <option key={size} value={size}>{size}</option>
        ))}
      </select>
      <button onClick={handleAddToCart} disabled={!selectedSize}>Add to Cart</button>
    </div>
  );
};

export default ProductCard;
