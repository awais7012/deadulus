import React, { useState } from 'react';
import ProductList from './components/ProductList';
import Cart from './components/Cart';

function App() {
  const [cartItems, setCartItems] = useState([]);

  const handleAddToCart = (product) => {
    setCartItems((prevItems) => [...prevItems, product]);
  };

  const handleUpdateCart = (updatedItems) => {
    setCartItems(updatedItems);
  };

  return (
    <div className="app">
      <ProductList onAddToCart={handleAddToCart} />
      <Cart items={cartItems} onUpdateCart={handleUpdateCart} />
    </div>
  );
}

export default App;
