import React, { useState } from 'react';
import { products } from './data';

const App = () => {
  const [cart, setCart] = useState([]);
  const [filter, setFilter] = useState('all');

  const addToCart = (id) => {
    setCart(prevCart => {
      const item = prevCart.find(item => item.id === id);
      if (item) {
        return prevCart.map(item => item.id === id ? { ...item, qty: item.qty + 1 } : item);
      } else {
        return [...prevCart, { id, qty: 1 }];
      }
    });
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const handleFilterChange = (event) => {
    setFilter(event.target.value);
  };

  const filteredProducts = products.filter(product => filter === 'all' || product.roast === filter);

  return (
    <div className="app">
      <header className="header">
        <h1>Coffee Corner</h1>
        <div className="filter">
          <button onClick={() => setFilter('all')}>All</button>
          <button onClick={() => setFilter('light')}>Light</button>
          <button onClick={() => setFilter('medium')}>Medium</button>
          <button onClick={() => setFilter('dark')}>Dark</button>
        </div>
        <button className="cart-button" onClick={() => console.log('Open cart')}>Cart (0)</button>
      </header>
      <main className="main">
        <section className="product-grid">
          {filteredProducts.map(product => (
            <div key={product.id} className="product-card">
              <div className="product-image">{product.roast[0]}</div>
              <h2>{product.name}</h2>
              <p>{product.detail}</p>
              <p>${product.price.toFixed(2)}</p>
              <button onClick={() => addToCart(product.id)}>Add to Cart</button>
            </div>
          ))}
        </section>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Coffee Corner</p>
      </footer>
    </div>
  );
};

export default App;
