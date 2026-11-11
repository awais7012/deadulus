import React, { useState } from 'react';
import { products } from './data';
import './index.css';

const App = () => {
  const [showCart, setShowCart] = useState(false);
  const [cart, setCart] = useState([]);
  const [filter, setFilter] = useState('all');

  const addToCart = (product) => {
    setCart((prevCart) =>
      prevCart.some((item) => item.id === product.id)
        ? prevCart.map((item) =>
            item.id === product.id ? { ...item, qty: item.qty + 1 } : item
          )
        : [...prevCart, { ...product, qty: 1 }]
    );
  };

  const removeFromCart = (id) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== id));
  };

  const updateCartItemQty = (id, qty) => {
    setCart((prevCart) =>
      prevCart.map((item) =>
        item.id === id ? { ...item, qty: Math.max(1, qty) } : item
      )
    );
  };

  const filteredProducts = filter === 'all' ? products : products.filter((p) => p.roast === filter);

  return (
    <div className="app">
      <header className="header">
        <h1>Coffee Corner</h1>
        <div className="filter-chips">
          <button onClick={() => setFilter('all')} className={filter === 'all' ? 'active' : ''}>All</button>
          <button onClick={() => setFilter('light')} className={filter === 'light' ? 'active' : ''}>Light</button>
          <button onClick={() => setFilter('medium')} className={filter === 'medium' ? 'active' : ''}>Medium</button>
          <button onClick={() => setFilter('dark')} className={filter === 'dark' ? 'active' : ''}>Dark</button>
        </div>
        <button className="cart-button" onClick={() => setShowCart(!showCart)}>
          Cart ({cart.reduce((total, item) => total + item.qty, 0)})
        </button>
      </header>
      <main className="main">
        <div className="product-grid">
          {filteredProducts.map((product) => (
            <div key={product.id} className="product-card">
              <div className="product-image">{product.roast[0]}</div>
              <h2>{product.name}</h2>
              <p>{product.roast} roast, {product.weight}</p>
              <p>${product.price.toFixed(2)}</p>
              <button onClick={() => addToCart(product)} className="add-to-cart">Add to Cart</button>
            </div>
          ))}
        </div>
      </main>
      {showCart && (
        <div className="cart-drawer">
          <h2>Cart</h2>
          {cart.length > 0 ? (
            <ul>
              {cart.map((item) => (
                <li key={item.id}>
                  <span>{item.name}</span>
                  <span>${item.price.toFixed(2)}</span>
                  <span>
                    <button onClick={() => updateCartItemQty(item.id, item.qty - 1)}>-</button>
                    {item.qty}
                    <button onClick={() => updateCartItemQty(item.id, item.qty + 1)}>+</button>
                  </span>
                  <span>${(item.price * item.qty).toFixed(2)}</span>
                  <button onClick={() => removeFromCart(item.id)}>Remove</button>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nothing here yet.</p>
          )}
          <div className="cart-total">
            <strong>Subtotal:</strong> ${cart.reduce((total, item) => total + item.price * item.qty, 0).toFixed(2)}
          </div>
          <button className="checkout-button">Checkout</button>
        </div>
      )}
    </div>
  );
};

export default App;
