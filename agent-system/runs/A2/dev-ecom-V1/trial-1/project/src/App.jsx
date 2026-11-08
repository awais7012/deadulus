import React, { useState } from 'react';
import ProductList from './ProductList';
import FilterButtons from './FilterButtons';
import Cart from './Cart';
import { products } from './data';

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

  const removeFromCart = (product) => {
    setCart(cart.filter(item => item.id !== product.id));
  };

  const increaseQuantity = (product) => {
    setCart(cart.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item));
  };

  const decreaseQuantity = (product) => {
    setCart(cart.map(item => item.id === product.id ? { ...item, quantity: item.quantity - 1 } : item).filter(item => item.quantity > 0));
  };

  const handleFilter = (newFilter) => {
    setFilter(newFilter);
  };

  return (
    <div className="app">
      <header>
        <h1>Coffee Shop</h1>
      </header>
      <main>
        <FilterButtons handleFilter={handleFilter} filter={filter} />
        <ProductList addToCart={addToCart} filter={filter} />
        <Cart cart={cart} removeFromCart={removeFromCart} increaseQuantity={increaseQuantity} decreaseQuantity={decreaseQuantity} />
      </main>
      <footer>
        <p>&copy; 2023 Coffee Shop</p>
      </footer>
    </div>
  );
};

export default App;
