import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Espresso Roast', roast: 'dark', weight: '100g', price: 12.99 },
  { id: 2, name: 'French Roast', roast: 'dark', weight: '200g', price: 15.99 },
  { id: 3, name: 'Sumatra Roast', roast: 'dark', weight: '250g', price: 17.99 },
  { id: 4, name: 'Colombian Roast', roast: 'medium', weight: '100g', price: 10.99 },
  { id: 5, name: 'Ethiopian Roast', roast: 'medium', weight: '200g', price: 13.99 },
  { id: 6, name: 'Guatemalan Roast', roast: 'medium', weight: '250g', price: 15.99 },
  { id: 7, name: 'Kenyan Roast', roast: 'light', weight: '100g', price: 8.99 },
  { id: 8, name: 'Sumatra Light Roast', roast: 'light', weight: '200g', price: 11.99 },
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

  const updateQuantity = (productId, quantity) => {
    setCart(
      cart.map((item) =>
        item.id === productId ? { ...item, quantity } : item
      )
    );
  };

  const filteredProducts = products.filter((product) =>
    filter === 'all' ? true : product.roast === filter
  );

  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);

  return (
    <div className="App">
      <header className="header">
        <div className="store-name">JavaBeans</div>
        <div className="search-filter">
          <button onClick={() => setFilter('light')}>Light</button>
          <button onClick={() => setFilter('medium')}>Medium</button>
          <button onClick={() => setFilter('dark')}>Dark</button>
        </div>
        <div className="cart-button">
          <span>{cart.length}</span>
        </div>
      </header>
      <div className="hero-band">
        <h1>Welcome to JavaBeans</h1>
        <p>Discover the best coffee from around the world</p>
      </div>
      <div className="product-grid">
        {filteredProducts.map((product) => (
          <div key={product.id} className="product-card">
            <div className="image" style={{ background: 'linear-gradient(to right, #e0e0e0, #f0f0f0)' }}></div>
            <div className="details">
              <h3>{product.name}</h3>
              <p>{product.roast} roast</p>
              <p>${product.price.toFixed(2)}</p>
              <button onClick={() => addToCart(product)}>Add to cart</button>
            </div>
          </div>
        ))}
      </div>
      <div className="cart-drawer">
        <div className="cart-items">
          {cart.length > 0 ? (
            cart.map((item) => (
              <div key={item.id} className="cart-item">
                <div className="item-details">
                  <p>{item.name}</p>
                  <p>${item.price.toFixed(2)}</p>
                </div>
                <div className="quantity-controls">
                  <button onClick={() => updateQuantity(item.id, item.quantity - 1)}>-</button>
                  <span>{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.id, item.quantity + 1)}>+</button>
                </div>
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
              </div>
            ))
          ) : (
            <div className="empty-state">Your cart is empty</div>
          )}
        </div>
        <div className="subtotal">
          <p>Subtotal: ${subtotal.toFixed(2)}</p>
        </div>
        <button className="checkout-button">Checkout</button>
      </div>
      <footer className="footer">
        <a href="#">Privacy Policy</a>
        <a href="#">Terms of Service</a>
      </footer>
    </div>
  );
};

export default App;
