import React, { useState } from 'react';
import { products } from './data';
import './index.css';

const App = () => {
  const [cart, setCart] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);

  const addToCart = (product) => {
    if (!selectedSize) {
      alert('Please select a size');
      return;
    }
    setCart((prevCart) => {
      const existingItem = prevCart.find((item) => item.id === product.id && item.size === selectedSize);
      if (existingItem) {
        return prevCart.map((item) =>
          item.id === product.id && item.size === selectedSize ? { ...item, quantity: item.quantity + 1 } : item
        );
      } else {
        return [...prevCart, { ...product, size: selectedSize, quantity: 1 }];
      }
    });
    setSelectedSize(null);
  };

  const removeFromCart = (productId, size) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== productId || item.size !== size));
  };

  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Sneaker Store</h1>
        <button className="cart-button" onClick={() => alert('Cart functionality coming soon')}>
          Cart ({cart.length})
        </button>
      </header>
      <main className="main">
        <h2>Featured Sneakers</h2>
        <div className="product-grid">
          {products.map((product) => (
            <div key={product.id} className="product-card">
              <div className="product-image">👟</div>
              <h3>{product.name}</h3>
              <p>{product.brand}</p>
              <p>${product.price}</p>
              <select value={selectedSize} onChange={(e) => setSelectedSize(e.target.value)}>
                <option value="">Select Size</option>
                {product.sizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <button className="add-to-cart-button" onClick={() => addToCart(product)}>
                Add to Cart
              </button>
            </div>
          ))}
        </div>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Sneaker Store. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
