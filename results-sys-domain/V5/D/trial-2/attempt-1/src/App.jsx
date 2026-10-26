import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Smartphone', specs: '128GB, 12MP', price: 799.99, stock: 10 },
  { id: 2, name: 'Laptop', specs: '16GB RAM, 512GB SSD', price: 1299.99, stock: 5 },
  { id: 3, name: 'Smartwatch', specs: '1.5" Display', price: 199.99, stock: 20 },
  { id: 4, name: 'Headphones', specs: 'True Wireless', price: 99.99, stock: 15 },
  { id: 5, name: 'Camera', specs: '20MP', price: 499.99, stock: 8 },
  { id: 6, name: 'Tablet', specs: '10.5" Display', price: 399.99, stock: 12 },
  { id: 7, name: 'Keyboard', specs: 'Mechanical', price: 79.99, stock: 30 },
  { id: 8, name: 'Mouse', specs: 'Gaming', price: 49.99, stock: 25 },
];

const App = () => {
  const [cart, setCart] = useState([]);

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
        item.id === productId ? { ...item, quantity: item.quantity - 1 } : item
      )
    );
  };

  const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0).toFixed(2);

  return (
    <div className="App">
      <header className="header">
        <div className="store-name">Gadget Store</div>
        <div className="search-filter">Search/Filter</div>
        <div className="cart-button" onClick={() => console.log('Open Cart')}>
          Cart (0)
        </div>
      </header>
      <div className="hero-band">
        <h1>Welcome to Gadget Store</h1>
        <p>Explore the latest gadgets</p>
      </div>
      <div className="product-grid">
        {products.map((product) => (
          <div key={product.id} className="product-card">
            <div className="product-image" style={{ backgroundImage: 'linear-gradient(to right, #4F46E5, #4338CA)' }}></div>
            <div className="product-details">
              <div className="product-name">{product.name}</div>
              <div className="product-specs">{product.specs}</div>
              <div className="product-price">${product.price.toFixed(2)}</div>
              <button onClick={() => addToCart(product)}>Add to Cart</button>
            </div>
          </div>
        ))}
      </div>
      <div className="cart-drawer">
        <div className="cart-header">Cart</div>
        <div className="cart-items">
          {cart.map((item) => (
            <div key={item.id} className="cart-item">
              <div className="cart-item-details">
                <div className="cart-item-name">{item.name}</div>
                <div className="cart-item-price">${item.price.toFixed(2)}</div>
              </div>
              <div className="cart-item-quantity">
                <button onClick={() => decreaseQuantity(item.id)} disabled={item.quantity === 1}>-</button>
                <div className="cart-item-quantity-value">{item.quantity}</div>
                <button onClick={() => increaseQuantity(item.id)} disabled={item.quantity === item.stock}>+</button>
              </div>
              <button onClick={() => removeFromCart(item.id)}>Remove</button>
            </div>
          ))}
        </div>
        <div className="cart-subtotal">Subtotal: ${subtotal}</div>
        <button className="cart-checkout">Checkout</button>
      </div>
      <footer className="footer">
        <div className="footer-links">
          <a href="#">Privacy Policy</a>
          <a href="#">Terms of Service</a>
          <a href="#">Contact Us</a>
        </div>
      </footer>
    </div>
  );
};

export default App;
