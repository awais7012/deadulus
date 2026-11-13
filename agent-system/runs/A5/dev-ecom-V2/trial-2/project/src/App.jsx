import React, { useState } from 'react';
import products from './data.js';
import './index.css';

const App = () => {
  const [cart, setCart] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);

  const addToCart = (id) => {
    if (!selectedSize) {
      alert('Please select a size before adding to cart.');
      return;
    }

    setCart((prevCart) =>
      prevCart.some(item => item.id === id)
        ? prevCart.map(item => item.id === id ? { ...item, qty: item.qty + 1 } : item)
        : [...prevCart, { id, qty: 1, size: selectedSize }]
    );
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const increaseQuantity = (id) => {
    setCart(prevCart =>
      prevCart.map(item => item.id === id ? { ...item, qty: item.qty + 1 } : item)
    );
  };

  const decreaseQuantity = (id) => {
    setCart(prevCart =>
      prevCart.map(item => item.id === id ? { ...item, qty: item.qty - 1 } : item)
    );
  };

  const getTotal = () => {
    return cart.reduce((total, item) => total + item.price * item.qty, 0);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Sneaker Store</h1>
        <button className="cart-button" onClick={() => console.log('Open cart')}>
          Cart ({cart.length})
        </button>
      </header>
      <main className="main">
        <section className="product-grid">
          {products.map(product => (
            <div key={product.id} className="product-card">
              <img src="data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20width=%27640%27%20height=%27400%27%3E%3Cdefs%3E%3ClinearGradient%20id=%27g%27%20x1=%270%27%20y1=%270%27%20x2=%271%27%20y2=%271%27%3E%3Cstop%20offset=%270%27%20stop-color=%27hsl(138%252C62%25%252C58%25)%27/%3E%3Cstop%20offset=%271%27%20stop-color=%27hsl(204%252C58%25%252C42%25)%27/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width=%27640%27%20height=%27400%27%20fill=%27url(%2523g)%27/%3E%3C/svg%3E" alt={product.name} className="product-image" />
              <h2>{product.name}</h2>
              <p>{product.brand}</p>
              <p>{product.detail}</p>
              <p>${product.price.toFixed(2)}</p>
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
                className="size-select"
              >
                <option value="">Select Size</option>
                {product.sizes.map(size => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <button onClick={() => addToCart(product.id)} className="add-to-cart-button">
                Add to Cart
              </button>
            </div>
          ))}
        </section>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Sneaker Store</p>
      </footer>
    </div>
  );
};

export default App;
