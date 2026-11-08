import React, { useState } from 'react';
import ProductGrid from './ProductGrid';
import CartPanel from './CartPanel';
import RoastFilter from './RoastFilter';
import { products } from './data';

const App = () => {
  const [cartItems, setCartItems] = useState([]);
  const [selectedRoast, setSelectedRoast] = useState('all');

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
    setCartItems(prevItems => prevItems.map(item => (item.id === id ? { ...item, qty: item.qty + 1 } : item)));
  };

  const decreaseQuantity = (id) => {
    setCartItems(prevItems =>
      prevItems.some(item => item.id === id && item.qty > 1)
        ? prevItems.map(item => (item.id === id ? { ...item, qty: item.qty - 1 } : item))
        : prevItems
    );
  };

  const filteredProducts = selectedRoast === 'all' ? products : products.filter(product => product.roastLevel === selectedRoast);

  const totalPrice = cartItems.reduce((total, item) => total + item.price * item.qty, 0);

  return (
    <div className="container">
      <RoastFilter selectedRoast={selectedRoast} onRoastChange={setSelectedRoast} />
      <ProductGrid products={filteredProducts} addToCart={addToCart} />
      <CartPanel
        cartItems={cartItems}
        removeFromCart={removeFromCart}
        increaseQuantity={increaseQuantity}
        decreaseQuantity={decreaseQuantity}
        totalPrice={totalPrice}
      />
    </div>
  );
};

export default App;