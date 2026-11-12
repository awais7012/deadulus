import React, { useState } from 'react';
import { products } from './data';
import './index.css';

const App = () => {
  const [cart, setCart] = useState([]);
  const [roastFilter, setRoastFilter] = useState('all');

  const add = (product) => {
    setCart((currentCart) =>
      currentCart.some((item) => item.id === product.id)
        ? currentCart.map((item) =>
            item.id === product.id ? { ...item, qty: item.qty + 1 } : item
          )
        : [...currentCart, { ...product, qty: 1 }]
    );
  };

  const remove = (productId) => {
    setCart((currentCart) =>
      currentCart.filter((item) => item.id !== productId)
    );
  };

  const total = cart.reduce((acc, item) => acc + item.qty * item.price, 0);

  const filteredProducts = roastFilter === 'all'
    ? products
    : products.filter((product) => product.roast === roastFilter);

  return (
    <div className="app">
      <header className="header">
        <h1>Coffee Corner</h1>
        <div className="roast-filter">
          <button
            onClick={() => setRoastFilter('all')}
            className={roastFilter === 'all' ? 'active' : ''}
          >
            All
          </button>
          <button
            onClick={() => setRoastFilter('light')}
            className={roastFilter === 'light' ? 'active' : ''}
          >
            Light
          </button>
          <button
            onClick={() => setRoastFilter('medium')}
            className={roastFilter === 'medium' ? 'active' : ''}
          >
            Medium
          </button>
          <button
            onClick={() => setRoastFilter('dark')}
            className={roastFilter === 'dark' ? 'active' : ''}
          >
            Dark
          </button>
        </div>
        <button className="cart-button" onClick={() => console.log(cart)}>
          Cart ({cart.length})
        </button>
      </header>
      <main className="main">
        <div className="product-grid">
          {filteredProducts.map((product) => (
            <div key={product.id} className="product-card">
              <div className="product-image">
                {product.roast === 'light' ? '☕️' : product.roast === 'medium' ? '☕️☕️' : '☕️☕️☕️'}
              </div>
              <div className="product-details">
                <h2>{product.name}</h2>
                <p>{product.roast} roast</p>
                <p>{product.weight}</p>
                <p>{product.price.toFixed(2)}</p>
                <button onClick={() => add(product)}>Add to Cart</button>
              </div>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart-panel">
        <h2>Cart</h2>
        <ul>
          {cart.map((item) => (
            <li key={item.id}>
              {item.name} x {item.qty} - {item.qty * item.price.toFixed(2)}
              <button onClick={() => remove(item.id)}>Remove</button>
            </li>
          ))}
        </ul>
        <p>Total: {total.toFixed(2)}</p>
      </aside>
    </div>
  );
};

export default App;
