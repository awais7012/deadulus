import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Snake Plant', light: 'Low', price: 19.99 },
  { id: 2, name: 'Monstera', light: 'Medium', price: 29.99 },
  { id: 3, name: 'Pothos', light: 'Low', price: 14.99 },
  { id: 4, name: 'Fiddle Leaf Fig', light: 'Bright', price: 49.99 },
  { id: 5, name: 'ZZ Plant', light: 'Low', price: 12.99 },
  { id: 6, name: 'Peace Lily', light: 'Low', price: 17.99 },
  { id: 7, name: 'Spider Plant', light: 'Low', price: 9.99 },
  { id: 8, name: 'Rubber Plant', light: 'Medium', price: 24.99 },
];

const App = () => {
  const [cart, setCart] = useState([]);
  const [filter, setFilter] = useState('All');

  const addToCart = (product) => {
    const existingItem = cart.find((item) => item.id === product.id);
    if (existingItem) {
      setCart(
        cart.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        )
      );
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
  };

  const removeFromCart = (productId) => {
    setCart(cart.filter((item) => item.id !== productId));
  };

  const increaseQuantity = (productId) => {
    setCart(
      cart.map((item) =>
        item.id === productId ? { ...item, quantity: item.quantity + 1 } : item
      )
    );
  };

  const decreaseQuantity = (productId) => {
    setCart(
      cart.map((item) =>
        item.id === productId ? { ...item, quantity: item.quantity - 1 } : item
      )
    );
  };

  const filteredProducts = products.filter((product) =>
    filter === 'All' || product.light === filter
  );

  return (
    <div className="app">
      <header className="header">
        <div className="store-name">Green Thumbs Up</div>
        <div className="search-filter">
          <button onClick={() => setFilter('All')}>All</button>
          <button onClick={() => setFilter('Low')}>Low Light</button>
          <button onClick={() => setFilter('Medium')}>Medium Light</button>
          <button onClick={() => setFilter('Bright')}>Bright Light</button>
        </div>
        <div className="cart-button">
          <span>{cart.reduce((total, item) => total + item.quantity, 0)}</span>
        </div>
      </header>
      <div className="hero-band">
        <h1>Welcome to Green Thumbs Up</h1>
        <p>Find the perfect plant for your space</p>
      </div>
      <div className="product-grid">
        {filteredProducts.map((product) => (
          <div key={product.id} className="product-card">
            <div className="product-image" style={{ background: 'linear-gradient(to right, #4F46E5, #4338CA)' }}></div>
            <div className="product-details">
              <div className="product-name">{product.name}</div>
              <div className="product-light">{product.light} Light</div>
              <div className="product-price">${product.price.toFixed(2)}</div>
              <button onClick={() => addToCart(product)}>Add to Cart</button>
            </div>
          </div>
        ))}
      </div>
      <div className="cart-drawer">
        <div className="cart-header">
          <span>Cart</span>
        </div>
        <div className="cart-items">
          {cart.length > 0 ? (
            cart.map((item) => (
              <div key={item.id} className="cart-item">
                <div className="cart-item-details">
                  <div className="cart-item-name">{item.name}</div>
                  <div className="cart-item-price">${item.price.toFixed(2)}</div>
                </div>
                <div className="cart-item-quantity">
                  <button onClick={() => decreaseQuantity(item.id)}>-</button>
                  <span>{item.quantity}</span>
                  <button onClick={() => increaseQuantity(item.id)}>+</button>
                </div>
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
              </div>
            ))
          ) : (
            <div className="cart-empty">Your cart is empty</div>
          )}
        </div>
        <div className="cart-total">
          <span>Subtotal: ${cart.reduce((total, item) => total + item.price * item.quantity, 0).toFixed(2)}</span>
        </div>
        <button className="cart-checkout">Checkout</button>
      </div>
      <footer className="footer">
        <div className="footer-links">
          <a href="#">Privacy Policy</a>
          <a href="#">Terms of Service</a>
          <a href="#">Contact Us</a>
        </div>
      </footer>
    </div>
  );
};

export default App;
