import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Air Max 97', brand: 'Nike', price: 199.99, sizes: ['S', 'M', 'L'] },
  { id: 2, name: 'Yeezy 350', brand: 'Adidas', price: 249.99, sizes: ['7', '8', '9'] },
  { id: 3, name: 'Ultra Boost', brand: 'Adidas', price: 199.99, sizes: ['6', '7', '8'] },
  { id: 4, name: 'Vans Old Skool', brand: 'Vans', price: 149.99, sizes: ['7', '8', '9'] },
  { id: 5, name: 'Converse Chuck Taylor', brand: 'Converse', price: 79.99, sizes: ['7', '8', '9'] },
  { id: 6, name: 'New Balance 990', brand: 'New Balance', price: 199.99, sizes: ['7', '8', '9'] },
  { id: 7, name: 'Puma Suede', brand: 'Puma', price: 129.99, sizes: ['7', '8', '9'] },
  { id: 8, name: 'Reebok Classic', brand: 'Reebok', price: 99.99, sizes: ['7', '8', '9'] },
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
      item.id === id && item.size === size ? { ...item, quantity: item.quantity - 1 } : item
    ));
  };

  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0).toFixed(2);

  return (
    <div className="App">
      <header className="header">
        <div className="store-name">Sneaker Store</div>
        <div className="search-filter">Search/Filter</div>
        <div className="cart-button" onClick={() => setCartOpen(!cartOpen)}>
          Cart ({cart.length})
        </div>
      </header>
      <div className="hero-band">
        <h1>Welcome to Sneaker Store</h1>
        <p>Shop the latest and greatest sneakers</p>
      </div>
      <div className="product-grid">
        {products.map(product => (
          <div key={product.id} className="product-card">
            <div className="product-image">👟</div>
            <div className="product-details">
              <div className="product-name">{product.name}</div>
              <div className="product-brand">{product.brand}</div>
              <div className="product-price">${product.price.toFixed(2)}</div>
              <select onChange={(e) => addToCart(product, e.target.value)}>
                {product.sizes.map(size => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
              <button onClick={() => addToCart(product, product.sizes[0])}>Add to Cart</button>
            </div>
          </div>
        ))}
      </div>
      {cartOpen && (
        <div className="cart-drawer">
          <div className="cart-header">Cart</div>
          <div className="cart-items">
            {cart.length === 0 ? (
              <div className="cart-empty">Your cart is empty</div>
            ) : (
              cart.map(item => (
                <div key={item.id + item.size} className="cart-item">
                  <div className="cart-item-name">{item.name}</div>
                  <div className="cart-item-size">{item.size}</div>
                  <div className="cart-item-price">${item.price.toFixed(2)}</div>
                  <div className="cart-item-quantity">
                    <button onClick={() => decreaseQuantity(item.id, item.size)}>-</button>
                    <span>{item.quantity}</span>
                    <button onClick={() => increaseQuantity(item.id, item.size)}>+</button>
                  </div>
                  <button onClick={() => removeFromCart(item.id, item.size)}>Remove</button>
                </div>
              ))
            )}
          </div>
          <div className="cart-subtotal">Subtotal: ${total}</div>
          <button className="cart-checkout">Checkout</button>
        </div>
      )}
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
