import React, { useState } from 'react';
import { products } from './data';
import './App.css';

const App = () => {
  const [cart, setCart] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortAscending, setSortAscending] = useState(true);

  const filteredProducts = products.filter(product =>
    product.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.author.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedProducts = filteredProducts.sort((a, b) => {
    if (sortAscending) {
      return a.price - b.price;
    } else {
      return b.price - a.price;
    }
  });

  const addToCart = (id) => {
    setCart(prevCart =>
      prevCart.some(item => item.id === id)
        ? prevCart.map(item => item.id === id ? { ...item, qty: item.qty + 1 } : item)
        : [...prevCart, { id, qty: 1 }]
    );
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const toggleSort = () => {
    setSortAscending(prev => !prev);
  };

  const total = cart.reduce((acc, item) => acc + item.qty * item.price, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Bookstore</h1>
        <div className="search">
          <input
            type="text"
            placeholder="Search by title or author"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <button onClick={toggleSort}>
          {sortAscending ? 'Sort by Price (Low to High)' : 'Sort by Price (High to Low)'}
        </button>
        <div className="cart">
          <span>Cart ({cart.reduce((acc, item) => acc + item.qty, 0)})</span>
        </div>
      </header>
      <main className="main">
        <div className="product-grid">
          {sortedProducts.map(product => (
            <div key={product.id} className="product-card">
              <div className="product-image">{product.image}</div>
              <div className="product-details">
                <h2>{product.title}</h2>
                <p>{product.author}</p>
                <p>{product.genre}</p>
                <p>{product.rating}★</p>
                <p>${product.price.toFixed(2)}</p>
                <button onClick={() => addToCart(product.id)}>Add to Cart</button>
              </div>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart-panel">
        <h2>Cart</h2>
        {cart.length > 0 ? (
          <ul>
            {cart.map(item => (
              <li key={item.id}>
                <span>{item.qty} x {item.title}</span>
                <span>${(item.qty * item.price).toFixed(2)}</span>
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Your cart is empty.</p>
        )}
        <p>Total: ${total.toFixed(2)}</p>
        <button>Checkout</button>
      </aside>
    </div>
  );
};

export default App;
