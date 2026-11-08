import React, { useState } from 'react';
import data from './data';
import ProductCard from './components/ProductCard';
import CartPanel from './components/CartPanel';
import FilterChips from './components/FilterChips';

const App = () => {
  const [cart, setCart] = useState([]);
  const [activeFilter, setActiveFilter] = useState('all');

  const addToCart = (product) => {
    const existingItem = cart.find(item => item.id === product.id);
    if (existingItem) {
      setCart(cart.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
  };

  const increaseQuantity = (id) => {
    setCart(cart.map(item => item.id === id ? { ...item, quantity: item.quantity + 1 } : item));
  };

  const decreaseQuantity = (id) => {
    setCart(cart.map(item => item.id === id ? { ...item, quantity: item.quantity - 1 } : item).filter(item => item.quantity > 0));
  };

  const removeItem = (id) => {
    setCart(cart.filter(item => item.id !== id));
  };

  const filters = ['all', 'light', 'medium', 'dark'];
  const filteredProducts = activeFilter === 'all' ? data : data.filter(product => product.roast === activeFilter);

  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="app">
      <FilterChips filters={filters} activeFilter={activeFilter} onFilterChange={setActiveFilter} />
      <div className="product-grid">
        {filteredProducts.map(product => (
          <ProductCard key={product.id} product={product} addToCart={addToCart} />
        ))}
      </div>
      <CartPanel cart={cart} increaseQuantity={increaseQuantity} decreaseQuantity={decreaseQuantity} removeItem={removeItem} total={total} />
    </div>
  );
};

export default App;