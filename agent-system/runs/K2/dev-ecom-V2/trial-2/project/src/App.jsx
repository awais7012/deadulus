import React, { useState } from 'react';
import { products } from './data';
import './index.css';

const App = () => {
  const [cart, setCart] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);

  const addToCart = (product) => {
    if (!selectedSize) return alert('Please select a size');
    const item = { ...product, size: selectedSize, qty: 1 };
    setCart((prevCart) => {
      const existingItem = prevCart.find((i) => i.id === product.id && i.size === selectedSize);
      if (existingItem) {
        return prevCart.map((i) => (i.id === product.id && i.size === selectedSize ? { ...i, qty: i.qty + 1 } : i));
      } else {
        return [...prevCart, item];
      }
    });
  };

  const removeFromCart = (id, size) => {
    setCart((prevCart) => prevCart.filter((i) => i.id !== id || i.size !== size));
  };

  const total = cart.reduce((acc, item) => acc + item.price * item.qty, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Sneaker Store</h1>
        <button className="cart-button" onClick={() => console.log('Open cart')}>Cart ({cart.length})</button>
      </header>
      <main className="main">
        <h2>Products</h2>
        <div className="product-grid">
          {products.map((product) => (
            <div key={product.id} className="product-card">
              <img src={`data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2L2 22h20L12 2z"/></svg>`} alt={product.name} />
              <h3>{product.name}</h3>
              <p>{product.brand}</p>
              <p>${product.price.toFixed(2)}</p>
              <select value={selectedSize} onChange={(e) => setSelectedSize(e.target.value)}>
                <option value="">Select size</option>
                {product.sizes.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
              <button className="add-to-cart" onClick={() => addToCart(product)}>Add to cart</button>
            </div>
          ))}
        </div>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Sneaker Store</p>
      </footer>
    </div>
  );
};

export default App;
