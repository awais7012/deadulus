import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { cartSlice } from './cartSlice';
import ProductCard from './ProductCard';
import CartPanel from './CartPanel';
import { products } from './data';

const store = configureStore({
  reducer: {
    cart: cartSlice.reducer
  }
});

const App = () => {
  return (
    <Provider store={store}>
      <div className="app">
        <header className="header">
          <h1>Sneaker Store</h1>
          <button>Cart (0)</button>
        </header>
        <main className="main">
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} addToCart={addToCart} />
            ))}
          </div>
        </main>
        <aside className="cart-panel">
          <CartPanel />
        </aside>
      </div>
    </Provider>
  );
};

export default App;
