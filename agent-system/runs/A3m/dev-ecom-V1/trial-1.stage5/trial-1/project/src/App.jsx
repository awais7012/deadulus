import React, { useState } from 'react';
import { products } from './data';
import ProductCard from './components/ProductCard';
import CartPanel from './components/CartPanel';

const App = () => {
  const [cart, setCart] = useState([]);
  const [filter, setFilter] = useState('all');

  const addToCart = (product) => {
    const existingItem = cart.find(item => item.id === product.id);
    if (existingItem) {
      setCart(cart.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
  };

  const updateQuantity = (product, quantity) => {
    setCart(cart.map(item => item.id === product.id ? { ...item, quantity: item.quantity + quantity } : item));
  };

  const removeFromCart = (product) => {
    setCart(cart.filter(item => item.id !== product.id));
  };

  const filteredProducts = filter === 'all' ? products : products.filter(product => product.roast === filter);

  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="container">
      <div className="filter-chips">
        <div className="filter-chip" onClick={() => setFilter('all')} className={filter === 'all' ? 'active' : ''}>All</div>
        <div className="filter-chip" onClick={() => setFilter('light')} className={filter === 'light' ? 'active' : ''}>Light</div>
        <div className="filter-chip" onClick={() => setFilter('medium')} className={filter === 'medium' ? 'active' : ''}>Medium</div>
        <div className="filter-chip" onClick={() => setFilter('dark')} className={filter === 'dark' ? 'active' : ''}>Dark</div>
      </div>
      <div className="grid">
        {filteredProducts.map(product => (
          <ProductCard key={product.id} product={product} addToCart={addToCart} />
        ))}
      </div>
      <CartPanel cart={cart} updateQuantity={updateQuantity} removeFromCart={removeFromCart} total={total} />
    </div>
  );
};

export default App;