// Import necessary hooks and components
import React, { useState } from 'react';
import { products } from './data';
import './index.css';

// Define the App component
function App() {
  const [cart, setCart] = useState([]);
  const [filter, setFilter] = useState('all');

  // Add product to cart
  const addToCart = (product) => {
    setCart((prevCart) =>
      prevCart.some((item) => item.id === product.id)
        ? prevCart.map((item) => (item.id === product.id ? { ...item, qty: item.qty + 1 } : item))
        : [...prevCart, { ...product, qty: 1 }]
    );
  };

  // Remove product from cart
  const removeFromCart = (productId) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== productId));
  };

  // Filter products by roast level
  const filteredProducts = products.filter((product) =>
    filter === 'all' ? true : product.roast === filter
  );

  // Calculate total price
  const totalPrice = cart.reduce((total, item) => total + item.price * item.qty, 0);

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
        <button className="cart-button" onClick={() => console.log('Open cart')}>
          Cart ({cart.reduce((total, item) => total + item.qty, 0)})
        </button>
      </header>
      <main className="main">
        <div className="product-grid">
          {filteredProducts.map((product) => (
            <div key={product.id} className="product-card">
              <div className="product-image">☕</div>
              <h2>{product.name}</h2>
              <p>{product.roast} roast, {product.weight}</p>
              <p>${product.price.toFixed(2)}</p>
              <button className="add-to-cart" onClick={() => addToCart(product)}>Add to Cart</button>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart-panel">
        <h2>Cart</h2>
        <ul>
          {cart.map((item) => (
            <li key={item.id}>
              {item.name} x {item.qty} = ${item.price * item.qty.toFixed(2)}
              <button onClick={() => removeFromCart(item.id)}>Remove</button>
            </li>
          ))}
        </ul>
        <p>Total: ${totalPrice.toFixed(2)}</p>
        <button className="checkout-button">Checkout</button>
      </aside>
    </div>
  );
}

export default App;
