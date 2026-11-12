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
          item.id === product.id && item.size === selectedSize ? { ...item, qty: item.qty + 1 } : item
        );
      } else {
        return [...prevCart, { ...product, size: selectedSize, qty: 1 }];
      }
    });
    setSelectedSize(null);
  };

  const removeFromCart = (id, size) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== id || item.size !== size));
  };

  const total = cart.reduce((acc, item) => acc + item.qty * item.price, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Sneaker Store</h1>
        <button className="cart-button" onClick={() => console.log('Open cart')}>
          Cart ({cart.length})
        </button>
      </header>
      <main className="main">
        <h2>Products</h2>
        <div className="product-grid">
          {products.map((product) => (
            <div key={product.id} className="product-card">
              <div className="product-image">👟</div>
              <h3>{product.name}</h3>
              <p>{product.brand}</p>
              <p>${product.price}</p>
              <select
                value={selectedSize || ''}
                onChange={(e) => setSelectedSize(e.target.value)}
                disabled={cart.some((item) => item.id === product.id)}
              >
                <option value="">Select size</option>
                {product.sizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <button onClick={() => addToCart(product)}>Add to Cart</button>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart-panel">
        <h2>Cart</h2>
        <ul>
          {cart.map((item) => (
            <li key={item.id}>
              {item.name} - {item.size} x {item.qty} = ${item.qty * item.price}
              <button onClick={() => removeFromCart(item.id, item.size)}>Remove</button>
            </li>
          ))}
        </ul>
        <p>Total: ${total.toFixed(2)}</p>
        <button onClick={() => console.log('Checkout')}>Checkout</button>
      </aside>
    </div>
  );
};

export default App;
