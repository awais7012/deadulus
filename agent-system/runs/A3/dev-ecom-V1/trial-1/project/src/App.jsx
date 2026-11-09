import React, { useState } from 'react';
import ProductGrid from './ProductGrid';
import CartPanel from './CartPanel';
import RoastFilter from './RoastFilter';
import { products } from './data';

const App = () => {
  const [cartItems, setCartItems] = useState([]);
  const [selectedRoast, setSelectedRoast] = useState('');

  const addToCart = (id) => {
    setCartItems(prevItems =>
      prevItems.some(item => item.id === id)
        ? prevItems.map(item => (item.id === id ? { ...item, qty: item.qty + 1 } : item))
        : [...prevItems, { id, qty: 1 }]
    );
  };

  const removeFromCart = (id) => {
    setCartItems(prevItems => prevItems.filter(item => item.id !== id));
  };

  const increaseQuantity = (id) => {
    setCartItems(prevItems =>
      prevItems.map(item => (item.id === id ? { ...item, qty: item.qty + 1 } : item))
    );
  };

  const decreaseQuantity = (id) => {
    setCartItems(prevItems =>
      prevItems.map(item => (item.id === id ? { ...item, qty: item.qty > 1 ? item.qty - 1 : 1 } : item))
    );
  };

  const filteredProducts = selectedRoast
    ? products.filter(product => product.roastLevel === selectedRoast)
    : products;

  return (
    <div className="app">
      <header className="header">
        <h1>Coffee Shop Storefront</h1>
        <RoastFilter selectedRoast={selectedRoast} setSelectedRoast={setSelectedRoast} />
        <button className="cart-button">Cart (0)</button>
      </header>
      <main className="main">
        <ProductGrid products={filteredProducts} addToCart={addToCart} />
      </main>
      <aside className="cart-panel">
        <CartPanel
          cartItems={cartItems}
          removeFromCart={removeFromCart}
          increaseQuantity={increaseQuantity}
          decreaseQuantity={decreaseQuantity}
        />
      </aside>
    </div>
  );
};

export default App;
