import React, { useState } from 'react';
import products from './data';
import ProductCard from './ProductCard';
import CartPanel from './CartPanel';

const App = () => {
  const [cartItems, setCartItems] = useState([]);

  const addToCart = (id, size) => {
    setCartItems(prevCart => {
      const existingItem = prevCart.find(item => item.id === id);
      if (existingItem) {
        return prevCart.map(item => 
          item.id === id ? { ...item, qty: item.qty + 1 } : item
        );
      } else {
        return [...prevCart, { id, size, qty: 1 }];
      }
    });
  };

  const removeFromCart = (id) => {
    setCartItems(prevCart => prevCart.filter(item => item.id !== id));
  };

  const updateCartItem = (id, qty) => {
    setCartItems(prevCart => 
      prevCart.map(item => item.id === id ? { ...item, qty } : item)
    );
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Sneaker Store</h1>
        <button>Cart (0)</button>
      </header>
      <main className="main">
        <div className="product-grid">
          {products.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              addToCart={addToCart}
            />
          ))}
        </div>
      </main>
      <aside className="cart-panel">
        <CartPanel
          cartItems={cartItems}
          removeFromCart={removeFromCart}
          updateCartItem={updateCartItem}
        />
      </aside>
    </div>
  );
};

export default App;
