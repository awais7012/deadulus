import React, { useState } from 'react';
import { products } from './data';
import ProductGrid from './ProductGrid';
import CartPanel from './CartPanel';
import RoastLevelFilter from './RoastLevelFilter';

const App = () => {
  const [cartItems, setCartItems] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState(products);

  const addToCart = (id) => {
    setCartItems(prevItems => {
      const existingItem = prevItems.find(item => item.id === id);
      if (existingItem) {
        return prevItems.map(item => 
          item.id === id ? { ...item, qty: item.qty + 1 } : item
        );
      } else {
        return [...prevItems, { id, qty: 1 }];
      }
    });
  };

  const removeFromCart = (id) => {
    setCartItems(prevItems => prevItems.filter(item => item.id !== id));
  };

  const handleRoastLevelFilter = (roastLevel) => {
    setFilteredProducts(prevProducts => 
      prevProducts.filter(product => product.roastLevel === roastLevel)
    );
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Coffee Shop Storefront</h1>
        <RoastLevelFilter onFilter={handleRoastLevelFilter} />
        <CartPanel cartItems={cartItems} removeFromCart={removeFromCart} />
      </header>
      <main className="main">
        <ProductGrid products={filteredProducts} addToCart={addToCart} />
      </main>
      <footer className="footer">
        &copy; 2023 Coffee Shop Storefront
      </footer>
    </div>
  );
};

export default App;
