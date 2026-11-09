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
              <div className="product-image" style={{ backgroundImage: 'linear-gradient(to right, #6a11cb, #2575fc)' }}></div>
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
