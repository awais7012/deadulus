import React from 'react';

const ProductCard = ({ product, addToCart }) => {
  return (
    <div className="product-card">
      <img src={`https://via.placeholder.com/150?text=${product.name}`} alt={product.name} />
      <h3>{product.name}</h3>
      <p>{product.roast} roast</p>
      <p>{product.weight}</p>
      <p>${product.price}</p>
      <button onClick={() => addToCart(product)}>Add to Cart</button>
    </div>
  );
};

export default ProductCard;
