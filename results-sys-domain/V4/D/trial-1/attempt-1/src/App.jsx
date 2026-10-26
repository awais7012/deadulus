import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Snake Plant', light: 'Low', price: 29.99 },
  { id: 2, name: 'Monstera', light: 'Medium', price: 39.99 },
  { id: 3, name: 'Pothos', light: 'Low', price: 19.99 },
  { id: 4, name: 'Fiddle Leaf Fig', light: 'Bright', price: 79.99 },
  { id: 5, name: 'ZZ Plant', light: 'Low', price: 24.99 },
  { id: 6, name: 'Peace Lily', light: 'Medium', price: 29.99 },
  { id: 7, name: 'Spider Plant', light: 'Low', price: 14.99 },
  { id: 8, name: 'Rubber Plant', light: 'Medium', price: 29.99 },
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
        <div className="store-name">Green Thumbs Up</div>
        <div className="search-filter">
          <input type="text" placeholder="Search or filter" />
          <button>Filter</button>
        </div>
        <div className="cart-button">
          <span>{cart.length}</span>
        </div>
      </header>
      <div className="hero-band">
        <h1>Shop the Best Plants</h1>
        <p>Find the perfect plant for any room.</p>
      </div>
      <div className="category-chips">
        <button onClick={() => setCart(cart.filter((item) => item.light === 'Low'))}>Low Light</button>
        <button onClick={() => setCart(cart.filter((item) => item.light === 'Medium'))}>Medium Light</button>
        <button onClick={() => setCart(cart.filter((item) => item.light === 'Bright'))}>Bright Light</button>
      </div>
      <div className="product-grid">
        {products.map((product) => (
          <div key={product.id} className="product-card">
            <div className="image-area">
              <img src={`data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2L2 22h20L12 2z"/></svg>`} alt={product.name} />
            </div>
            <div className="details">
              <div className="name">{product.name}</div>
              <div className="light">{product.light} Light</div>
              <div className="price">${product.price.toFixed(2)}</div>
              <button onClick={() => addToCart(product)}>Add to Cart</button>
              <button onClick={() => toggleWishlist(product.id)}>
                {wishlist.some((item) => item.id === product.id) ? 'Remove from Wishlist' : 'Add to Wishlist'}
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="cart-drawer">
        {cart.length > 0 ? (
          <div>
            {cart.map((item) => (
              <div key={item.id} className="cart-item">
                <div className="name">{item.name}</div>
                <div className="price">${item.price.toFixed(2)}</div>
                <div className="quantity">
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
          <div className="empty-state">Your cart is empty.</div>
        )}
      </div>
      <footer className="footer">
        <a href="#">Privacy Policy</a>
        <a href="#">Terms of Service</a>
      </footer>
    </div>
  );
};

export default App;
