import React from 'react';

const products = [
  { id: 1, name: 'Product 1', price: 100, image: '/placeholder.jpg' },
  { id: 2, name: 'Product 2', price: 200, image: '/placeholder.jpg' },
  // Add more products as needed
];

const ProductList = ({ onAddToCart }) => {
  return (
    <div className="product-list">
      {products.map((product) => (
        <div key={product.id} className="product">
          <img src={product.image} alt={product.name} />
          <h2>{product.name}</h2>
          <p>{product.price}</p>
          <button onClick={() => onAddToCart(product)}>Add to cart</button>
        </div>
      ))}
    </div>
  );
};

export default ProductList;
