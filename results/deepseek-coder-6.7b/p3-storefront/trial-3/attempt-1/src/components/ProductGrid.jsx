import React from 'react';

const products = [
  { id: 1, name: 'Product 1', price: 100, image: 'placeholder1' },
  { id: 2, name: 'Product 2', price: 200, image: 'placeholder2' },
  { id: 3, name: 'Product 3', price: 300, image: 'placeholder3' },
  { id: 4, name: 'Product 4', price: 400, image: 'placeholder4' },
  { id: 5, name: 'Product 5', price: 500, image: 'placeholder5' },
  { id: 6, name: 'Product 6', price: 600, image: 'placeholder6' },
  { id: 7, name: 'Product 7', price: 700, image: 'placeholder7' },
  { id: 8, name: 'Product 8', price: 800, image: 'placeholder8' },
];

const ProductGrid = ({ addToCart }) => {
  return (
    <div className="product-grid">
      {products.map((product) => (
        <div key={product.id} className="product-card">
          <img src={product.image} alt={product.name} />
          <h2>{product.name}</h2>
          <p>${product.price}</p>
          <button onClick={() => addToCart(product)}>Add to cart</button>
        </div>
      ))}
    </div>
  );
};

export default ProductGrid;
