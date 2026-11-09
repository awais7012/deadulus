import React, { useState } from 'react';
import ProductGrid from './ProductGrid';
import CartPanel from './CartPanel';
import FilterChips from './FilterChips';
import products from './data.js';

const App = () => {
  const [cart, setCart] = useState([]);
  const [selectedRoast, setSelectedRoast] = useState('All');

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

  const increase = (id) => {
    setCart(prevCart => prevCart.map(item => item.id === id ? { ...item, qty: item.qty + 1 } : item));
  };

  const decrease = (id) => {
    setCart(prevCart => prevCart.map(item => item.id === id ? { ...item, qty: item.qty - 1 } : item));
  };

  const remove = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const filterProducts = (roast) => {
    setSelectedRoast(roast);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Coffee Shop Storefront</h1>
        <FilterChips selectedRoast={selectedRoast} onRoastChange={filterProducts} />
        <CartPanel cart={cart} onIncrease={increase} onDecrease={decrease} onRemove={remove} />
      </header>
      <main className="main">
        <ProductGrid onAddToCart={addToCart} />
      </main>
      <footer className="footer">
        <p>&copy; 2023 Coffee Shop Storefront</p>
      </footer>
    </div>
  );
};

export default App;
