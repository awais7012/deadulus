import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Espresso', roast: 'dark', weight: '100g', price: 12 },
  { id: 2, name: 'French Roast', roast: 'dark', weight: '200g', price: 15 },
  { id: 3, name: 'Sumatra', roast: 'medium', weight: '150g', price: 10 },
  { id: 4, name: 'Colombian', roast: 'medium', weight: '250g', price: 14 },
  { id: 5, name: 'Ethiopian', roast: 'light', weight: '120g', price: 8 },
  { id: 6, name: 'Guatemalan', roast: 'light', weight: '220g', price: 13 },
  { id: 7, name: 'Peruvian', roast: 'dark', weight: '180g', price: 16 },
  { id: 8, name: 'Brazilian', roast: 'medium', weight: '300g', price: 17 },
];

const App = () => {
  const [cart, setCart] = useState({});
  const [filter, setFilter] = useState('all');

  const addToCart = (product) => {
    if (cart[product.id]) {
      setCart({ ...cart, [product.id]: cart[product.id] + 1 });
    } else {
      setCart({ ...cart, [product.id]: 1 });
    }
  };

  const removeFromCart = (product) => {
    if (cart[product.id] > 1) {
      setCart({ ...cart, [product.id]: cart[product.id] - 1 });
    } else {
      setCart({ ...cart, [product.id]: undefined });
    }
  };

  const getTotal = () => {
    return Object.keys(cart).reduce((total, id) => {
      return total + cart[id] * products.find(p => p.id === parseInt(id)).price;
    }, 0);
  };

  return (
    <div className="app">
      <div className="filter-chips">
        <button onClick={() => setFilter('all')} className={filter === 'all' ? 'active' : ''}>All</button>
        <button onClick={() => setFilter('light')} className={filter === 'light' ? 'active' : ''}>Light</button>
        <button onClick={() => setFilter('medium')} className={filter === 'medium' ? 'active' : ''}>Medium</button>
        <button onClick={() => setFilter('dark')} className={filter === 'dark' ? 'active' : ''}>Dark</button>
      </div>
      <div className="product-grid">
        {products
          .filter(product => filter === 'all' || product.roast === filter)
          .map(product => (
            <div key={product.id} className="product-card">
              <img src="https://via.placeholder.com/150" alt={product.name} />
              <h3>{product.name}</h3>
              <p>Roast: {product.roast}</p>
              <p>Weight: {product.weight}</p>
              <p>Price: ${product.price}</p>
              <button onClick={() => addToCart(product)}>Add to Cart</button>
            </div>
          ))}
      </div>
      <div className="cart-panel">
        <h2>Cart</h2>
        {Object.keys(cart).map(id => (
          <div key={id} className="cart-item">
            <img src="https://via.placeholder.com/50" alt={products.find(p => p.id === parseInt(id)).name} />
            <h3>{products.find(p => p.id === parseInt(id)).name}</h3>
            <p>Quantity: {cart[id]}</p>
            <p>Price: ${products.find(p => p.id === parseInt(id)).price * cart[id]}</p>
            <button onClick={() => removeFromCart(products.find(p => p.id === parseInt(id)))}>Remove</button>
          </div>
        ))}
        <h3>Total: ${getTotal()}</h3>
      </div>
    </div>
  );
};

export default App;
