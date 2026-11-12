import React, { useState } from 'react';
import { products } from './data';
import './index.css';

const App = () => {
  const [cart, setCart] = useState([]);
  const [filter, setFilter] = useState('all');

  const addToCart = (id) => {
    setCart((prevCart) =>
      prevCart.some(item => item.id === id)
        ? prevCart.map(item => item.id === id ? { ...item, qty: item.qty + 1 } : item)
        : [...prevCart, { id, qty: 1 }]
    );
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const handleFilterChange = (event) => {
    setFilter(event.target.value);
  };

  const filteredProducts = products.filter(product => filter === 'all' || product.roast === filter);

  return (
    <div className="container">
      <header className="header">
        <h1>Coffee Shop</h1>
        <button onClick={() => setCart(prevCart => prevCart.length > 0 ? prevCart : [])}>
          Cart ({cart.reduce((total, item) => total + item.qty, 0)})
        </button>
      </header>
      <div className="hero">
        <h2>Welcome to Our Coffee Shop</h2>
        <p>Explore our selection of handcrafted coffees</p>
      </div>
      <div className="filter-chips">
        <button
          className={filter === 'all' ? 'filter-chip active' : 'filter-chip'}
          onClick={handleFilterChange}
          value="all"
        >
          All
        </button>
        <button
          className={filter === 'light' ? 'filter-chip active' : 'filter-chip'}
          onClick={handleFilterChange}
          value="light"
        >
          Light
        </button>
        <button
          className={filter === 'medium' ? 'filter-chip active' : 'filter-chip'}
          onClick={handleFilterChange}
          value="medium"
        >
          Medium
        </button>
        <button
          className={filter === 'dark' ? 'filter-chip active' : 'filter-chip'}
          onClick={handleFilterChange}
          value="dark"
        >
          Dark
        </button>
      </div>
      <div className="product-grid">
        {filteredProducts.map(product => (
          <div key={product.id} className="product-card">
            <img src="https://via.placeholder.com/240" alt={product.name} />
            <h3>{product.name}</h3>
            <p>{product.roast} roast, {product.weight}</p>
            <p>${product.price.toFixed(2)}</p>
            <button onClick={() => addToCart(product.id)}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart-drawer" style={{ transform: cart.length > 0 ? 'translateX(0)' : 'translateX(100%)' }}>
        <h2>Cart</h2>
        {cart.length > 0 ? (
          cart.map(item => (
            <div key={item.id} className="cart-item">
              <h3>{item.name}</h3>
              <p>${(item.price * item.qty).toFixed(2)}</p>
              <div>
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
                <input type="number" value={item.qty} onChange={(e) => setCart(prevCart => prevCart.map(i => i.id === item.id ? { ...i, qty: parseInt(e.target.value, 10) } : i))} />
              </div>
            </div>
          ))
        ) : (
          <p>Your cart is empty</p>
        )}
        <p className="cart-total">Total: ${cart.reduce((total, item) => total + item.price * item.qty, 0).toFixed(2)}</p>
        <button className="cart-checkout" onClick={() => {
          alert('Thank you for your order!');
          setCart([]);
        }}>Checkout</button>
      </div>
      <footer className="footer">
        <p>&copy; 2023 Coffee Shop. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
