import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Snake Plant', light: 'Low', price: 19.99 },
  { id: 2, name: 'Pothos', light: 'Medium', price: 29.99 },
  { id: 3, name: 'Monstera', light: 'Bright', price: 39.99 },
  { id: 4, name: 'ZZ Plant', light: 'Low', price: 14.99 },
  { id: 5, name: 'Fiddle Leaf Fig', light: 'Bright', price: 79.99 },
  { id: 6, name: 'Peace Lily', light: 'Low', price: 24.99 },
  { id: 7, name: 'Spider Plant', light: 'Medium', price: 19.99 },
  { id: 8, name: 'Rubber Plant', light: 'Bright', price: 29.99 },
];

const App = () => {
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);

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

  const toggleWishlist = (productId) => {
    const existingItem = wishlist.find((item) => item.id === productId);
    if (existingItem) {
      setWishlist(wishlist.filter((item) => item.id !== productId));
    } else {
      setWishlist([...wishlist, products.find((product) => product.id === productId)]);
    }
  };

  const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0).toFixed(2);

  return (
    <div className="App">
      <header className="header">
        <h1>Green Thumbs Up</h1>
        <div className="search-filter">
          <button>Low Light</button>
          <button>Medium Light</button>
          <button>Bright Light</button>
        </div>
        <button className="cart-button">Cart (0)</button>
      </header>
      <div className="hero-band">
        <h2>Grow Your Green Paradise</h2>
        <p>Find the perfect plants for your space</p>
      </div>
      <div className="product-grid">
        {products.map((product) => (
          <div key={product.id} className="product-card">
            <div className="image-area" onClick={() => toggleWishlist(product.id)}>
              {product.id === 1 && <span>❤️</span>}
              {product.id === 2 && <span>❤️</span>}
              {product.id === 3 && <span>❤️</span>}
              {product.id === 4 && <span>❤️</span>}
              {product.id === 5 && <span>❤️</span>}
              {product.id === 6 && <span>❤️</span>}
              {product.id === 7 && <span>❤️</span>}
              {product.id === 8 && <span>❤️</span>}
            </div>
            <h3>{product.name}</h3>
            <p>{product.light} Light</p>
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
                  <button onClick={() => setCart(cart.map((cartItem) => (cartItem.id === item.id ? { ...cartItem, quantity: cartItem.quantity - 1 } : cartItem)))}>-</button>
                  <span>{item.quantity}</span>
                  <button onClick={() => setCart(cart.map((cartItem) => (cartItem.id === item.id ? { ...cartItem, quantity: cartItem.quantity + 1 } : cartItem)))}>+</button>
                </div>
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
              </div>
            ))}
            <div className="subtotal">Subtotal: ${subtotal}</div>
            <button>Checkout</button>
          </div>
        ) : (
          <div className="empty-state">Your cart is empty</div>
        )}
      </div>
      <footer>
        <a href="#">Privacy Policy</a>
        <a href="#">Terms of Service</a>
        <a href="#">Contact Us</a>
      </footer>
    </div>
  );
};

export default App;
