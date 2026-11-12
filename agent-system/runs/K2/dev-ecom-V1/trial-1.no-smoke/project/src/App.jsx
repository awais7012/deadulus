import React, { useState } from 'react';
import { products } from './data';
import './index.css';

const App = () => {
  const [roastFilter, setRoastFilter] = useState('all');
  const [cart, setCart] = useState([]);

  const filteredProducts = products.filter(p => roastFilter === 'all' || p.roast === roastFilter);

  const addToCart = (product) => {
    setCart((prevCart) => {
      const existingItem = prevCart.find(item => item.id === product.id);
      if (existingItem) {
        return prevCart.map(item => 
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      } else {
        return [...prevCart, { ...product, quantity: 1 }];
      }
    });
  };

  const removeFromCart = (productId) => {
    setCart(prevCart => prevCart.filter(item => item.id !== productId));
  };

  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Coffee Corner</h1>
        <div className="filter-chips">
          <button onClick={() => setRoastFilter('all')} className={roastFilter === 'all' ? 'active' : ''}>All</button>
          <button onClick={() => setRoastFilter('dark')} className={roastFilter === 'dark' ? 'active' : ''}>Dark</button>
          <button onClick={() => setRoastFilter('medium')} className={roastFilter === 'medium' ? 'active' : ''}>Medium</button>
          <button onClick={() => setRoastFilter('light')} className={roastFilter === 'light' ? 'active' : ''}>Light</button>
        </div>
        <button className="cart-button" onClick={() => console.log('Open cart')}>
          Cart ({cart.length})
        </button>
      </header>
      <main className="main">
        <div className="product-grid">
          {filteredProducts.map(product => (
            <div key={product.id} className="product-card">
              <div className="product-image">{product.name}</div>
              <div className="product-details">
                <h2>{product.name}</h2>
                <p>{product.roast} roast, {product.weight}</p>
                <p>${product.price.toFixed(2)}</p>
                <button onClick={() => addToCart(product)}>Add to Cart</button>
              </div>
            </div>
          ))}
        </div>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Coffee Corner</p>
      </footer>
    </div>
  );
};

export default App;
