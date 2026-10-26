import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Espresso', roast: 'dark', weight: '100g', price: 12.99 },
  { id: 2, name: 'Cappuccino', roast: 'medium', weight: '200g', price: 15.99 },
  { id: 3, name: 'Latte', roast: 'light', weight: '250g', price: 14.99 },
  { id: 4, name: 'Americano', roast: 'dark', weight: '150g', price: 13.99 },
  { id: 5, name: 'Mocha', roast: 'medium', weight: '120g', price: 16.99 },
  { id: 6, name: 'Flat White', roast: 'light', weight: '200g', price: 15.99 },
  { id: 7, name: 'Cafe au Lait', roast: 'dark', weight: '100g', price: 12.99 },
  { id: 8, name: 'Espresso Macchiato', roast: 'medium', weight: '150g', price: 14.99 },
];

const App = () => {
  const [cart, setCart] = useState([]);
  const [filter, setFilter] = useState('all');

  const addToCart = (product) => {
    const existingItem = cart.find((item) => item.id === product.id);
    if (existingItem) {
      setCart(
        cart.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        )
      );
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
  };

  const removeFromCart = (productId) => {
    setCart(cart.filter((item) => item.id !== productId));
  };

  const increaseQuantity = (productId) => {
    setCart(
      cart.map((item) =>
        item.id === productId ? { ...item, quantity: item.quantity + 1 } : item
      )
    );
  };

  const decreaseQuantity = (productId) => {
    setCart(
      cart.map((item) =>
        item.id === productId && item.quantity > 1
          ? { ...item, quantity: item.quantity - 1 }
          : item
      )
    );
  };

  const filteredProducts = products.filter((product) =>
    filter === 'all' ? true : product.roast === filter
  );

  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0).toFixed(2);

  return (
    <div className="App">
      <header className="header">
        <h1>Coffee Haven</h1>
        <div className="search-filter">
          <button onClick={() => setFilter('light')}>Light</button>
          <button onClick={() => setFilter('medium')}>Medium</button>
          <button onClick={() => setFilter('dark')}>Dark</button>
        </div>
        <button className="cart-button">
          Cart ({cart.length})
        </button>
      </header>
      <div className="hero-band">
        <h2>Welcome to Coffee Haven</h2>
        <p>Discover the perfect cup of coffee for you.</p>
      </div>
      <div className="product-grid">
        {filteredProducts.map((product) => (
          <div key={product.id} className="product-card">
            <div className="product-image" style={{ backgroundImage: `linear-gradient(to right, #FAFAF9, #FFFFFF)` }} />
            <h3>{product.name}</h3>
            <p>{product.roast}</p>
            <p>${product.price.toFixed(2)}</p>
            <button onClick={() => addToCart(product)}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart-drawer">
        {cart.length > 0 ? (
          <div>
            {cart.map((item) => (
              <div key={item.id} className="cart-item">
                <h3>{item.name}</h3>
                <p>${item.price.toFixed(2)}</p>
                <div className="quantity-controls">
                  <button onClick={() => decreaseQuantity(item.id)}>-</button>
                  <span>{item.quantity}</span>
                  <button onClick={() => increaseQuantity(item.id)}>+</button>
                </div>
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
              </div>
            ))}
            <div className="subtotal">
              <p>Subtotal: ${subtotal}</p>
            </div>
            <button className="checkout-button">Checkout</button>
          </div>
        ) : (
          <div className="empty-state">
            <p>Your cart is empty.</p>
          </div>
        )}
      </div>
      <footer className="footer">
        <a href="#">Privacy Policy</a>
        <a href="#">Terms of Service</a>
        <a href="#">Contact Us</a>
      </footer>
    </div>
  );
};

export default App;
