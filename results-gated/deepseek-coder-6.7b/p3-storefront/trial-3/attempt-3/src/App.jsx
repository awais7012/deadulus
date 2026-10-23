import React, { useState } from 'react';
import ProductGrid from './components/ProductGrid';
import CartPanel from './components/CartPanel';

function App() {
  const [cartItems, setCartItems] = useState([]);

  const addToCart = (product) => {
    setCartItems((prevItems) => [...prevItems, product]);
  };

  const updateCartItem = (product, quantity) => {
    setCartItems((prevItems) => {
      return prevItems.map((item) => {
        if (item.id === product.id) {
          return { ...product, quantity };
        }
        return item;
      });
    });
  };

  const removeFromCart = (product) => {
    setCartItems((prevItems) => {
      return prevItems.filter((item) => item.id !== product.id);
    });
  };

  return (
    <div className="app">
      <ProductGrid addToCart={addToCart} />
      <CartPanel
        items={cartItems}
        updateItem={updateCartItem}
        removeItem={removeFromCart}
      />
    </div>
  );
}

export default App;
