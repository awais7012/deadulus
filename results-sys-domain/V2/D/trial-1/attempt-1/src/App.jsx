import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Air Max 97', brand: 'Nike', price: 199.99, sizes: ['9', '10', '11'] },
  { id: 2, name: 'Yeezy Boost 350', brand: 'Adidas', price: 249.99, sizes: ['7', '8', '9'] },
  { id: 3, name: 'Ultra Boost', brand: 'Adidas', price: 199.99, sizes: ['6', '7', '8'] },
  { id: 4, name: 'Air Jordan 1', brand: 'Nike', price: 249.99, sizes: ['8', '9', '10'] },
  { id: 5, name: 'Vans Old Skool', brand: 'Vans', price: 99.99, sizes: ['7', '8', '9'] },
  { id: 6, name: 'Converse Chuck Taylor', brand: 'Converse', price: 79.99, sizes: ['8', '9', '10'] },
  { id: 7, name: 'New Balance 990', brand: 'New Balance', price: 149.99, sizes: ['7', '8', '9'] },
  { id: 8, name: 'Puma RS-X', brand: 'Puma', price: 129.99, sizes: ['8', '9', '10'] },
];

const App = () => {
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);

  const addToCart = (product, size) => {
    const existingItem = cart.find(item => item.id === product.id && item.size === size);
    if (existingItem) {
      setCart(cart.map(item => 
        item.id === product.id && item.size === size ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else {
      setCart([...cart, { ...product, size, quantity: 1 }]);
    }
  };

  const removeFromCart = (id, size) => {
    setCart(cart.filter(item => item.id !== id || item.size !== size));
  };

  const increaseQuantity = (id, size) => {
    setCart(cart.map(item => 
      item.id === id && item.size === size ? { ...item, quantity: item.quantity + 1 } : item
    ));
  };

  const decreaseQuantity = (id, size) => {
    setCart(cart.map(item => 
      item.id === id && item.size === size ? { ...item, quantity: item.quantity > 1 ? item.quantity - 1 : 1 } : item
    ));
  };

  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0).toFixed(2);

  return (
    <div className="App">
      <header className="header">
        <div className="store-name">Sneaker Store</div>
        <div className="search-filter">Search/Filter</div>
        <button className="cart-button" onClick={() => setCartOpen(!cartOpen)}>
          Cart ({cart.length})
        </button>
      </header>
      <div className="hero-band">
        <h1>Welcome to Sneaker Store</h1>
        <p>Shop the latest and greatest sneakers</p>
      </div>
      <div className="product-grid">
        {products.map(product => (
          <div key={product.id} className="product-card">
            <div className="product-image" style={{ backgroundImage: 'linear-gradient(to right, #FAFAF9, #FFFFFF)' }}></div>
            <div className="product-details">
              <div className="product-name">{product.name}</div>
              <div className="product-size">Size: {product.sizes[0]}</div>
              <div className="product-price">${product.price.toFixed(2)}</div>
              <button className="add-to-cart" onClick={() => addToCart(product, product.sizes[0])}>Add to Cart</button>
            </div>
          </div>
        ))}
      </div>
      {cartOpen && (
        <div className="cart-drawer">
          <div className="cart-header">Your Cart</div>
          <div className="cart-items">
            {cart.length > 0 ? (
              cart.map(item => (
                <div key={item.id} className="cart-item">
                  <div className="cart-item-name">{item.name}</div>
                  <div className="cart-item-size">Size: {item.size}</div>
                  <div className="cart-item-price">${item.price.toFixed(2)}</div>
                  <div className="cart-item-quantity">
                    <button className="quantity-button" onClick={() => decreaseQuantity(item.id, item.size)}>-</button>
                    <span>{item.quantity}</span>
                    <button className="quantity-button" onClick={() => increaseQuantity(item.id, item.size)}>+</button>
                  </div>
                  <button className="remove-button" onClick={() => removeFromCart(item.id, item.size)}>Remove</button>
                </div>
              ))
            ) : (
              <div className="cart-empty">Your cart is empty</div>
            )}
          </div>
          <div className="cart-total">Subtotal: ${total}</div>
          <button className="checkout-button">Checkout</button>
        </div>
      )}
      <footer className="footer">
        <div className="footer-links">
          <a href="#">Privacy Policy</a>
          <a href="#">Terms of Service</a>
        </div>
      </footer>
    </div>
  );
};

export default App;
