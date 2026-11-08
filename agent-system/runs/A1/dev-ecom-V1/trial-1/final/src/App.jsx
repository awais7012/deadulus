import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Espresso', roast: 'dark', weight: '100g', price: 12 },
  { id: 2, name: 'Cappuccino', roast: 'medium', weight: '150g', price: 15 },
  { id: 3, name: 'Latte', roast: 'light', weight: '200g', price: 18 },
  { id: 4, name: 'Americano', roast: 'medium', weight: '120g', price: 10 },
  { id: 5, name: 'Mocha', roast: 'dark', weight: '180g', price: 20 },
  { id: 6, name: 'Flat White', roast: 'medium', weight: '130g', price: 17 },
  { id: 7, name: 'Cafe au Lait', roast: 'light', weight: '160g', price: 14 },
  { id: 8, name: 'Espresso Macchiato', roast: 'medium', weight: '110g', price: 13 },
];

const App = () => {
  const [cart, setCart] = useState({});
  const [filter, setFilter] = useState('all');

  const addToCart = (id) => {
    setCart((prevCart) => {
      const updatedCart = { ...prevCart };
      updatedCart[id] = (updatedCart[id] || 0) + 1;
      return updatedCart;
    });
  };

  const removeFromCart = (id) => {
    setCart((prevCart) => {
      const updatedCart = { ...prevCart };
      if (updatedCart[id] > 1) {
        updatedCart[id] -= 1;
      } else {
        delete updatedCart[id];
      }
      return updatedCart;
    });
  };

  const getTotal = () => {
    return Object.keys(cart).reduce((total, id) => {
      const product = products.find((p) => p.id === parseInt(id));
      return total + product.price * cart[id];
    }, 0);
  };

  const handleFilterChange = (event) => {
    setFilter(event.target.value);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Coffee Shop</h1>
      </header>
      <main className="main">
        <div className="filter-chips">
          <button onClick={() => setFilter('all')} disabled={filter === 'all'}>All</button>
          <button onClick={() => setFilter('light')} disabled={filter === 'light'}>Light</button>
          <button onClick={() => setFilter('medium')} disabled={filter === 'medium'}>Medium</button>
          <button onClick={() => setFilter('dark')} disabled={filter === 'dark'}>Dark</button>
        </div>
        <div className="product-grid">
          {products
            .filter((product) => filter === 'all' || product.roast === filter)
            .map((product) => (
              <div key={product.id} className="product-card">
                <img src="https://via.placeholder.com/150" alt={product.name} />
                <h2>{product.name}</h2>
                <p>{product.roast}</p>
                <p>{product.weight}</p>
                <p>${product.price}</p>
                <button onClick={() => addToCart(product.id)}>Add to Cart</button>
              </div>
            ))}
        </div>
        <div className="cart-panel">
          <h2>Cart</h2>
          {Object.keys(cart).map((id) => {
            const product = products.find((p) => p.id === parseInt(id));
            return (
              <div key={id} className="cart-item">
                <img src="https://via.placeholder.com/50" alt={product.name} />
                <h3>{product.name}</h3>
                <p>{product.weight}</p>
                <p>${product.price}</p>
                <div className="quantity-controls">
                  <button onClick={() => removeFromCart(id)}>-</button>
                  <span>{cart[id]}</span>
                  <button onClick={() => addToCart(id)}>+</button>
                </div>
                <button onClick={() => removeFromCart(id)}>Remove</button>
              </div>
            );
          })}
          <p>Total: ${getTotal()}</p>
        </div>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Coffee Shop</p>
      </footer>
    </div>
  );
};

export default App;
