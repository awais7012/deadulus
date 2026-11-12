import React, { useState } from 'react';
import { products } from './data';

const App = () => {
  const [cart, setCart] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);

  const addToCart = (id) => {
    if (!selectedSize) {
      alert('Please select a size.');
      return;
    }

    setCart((prevCart) =>
      prevCart.some(item => item.id === id)
        ? prevCart.map(item => item.id === id ? { ...item, qty: item.qty + 1 } : item)
        : [...prevCart, { id, qty: 1, size: selectedSize }]
    );
    setSelectedSize(null);
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const increaseQuantity = (id) => {
    setCart(prevCart => prevCart.map(item => item.id === id ? { ...item, qty: item.qty + 1 } : item));
  };

  const decreaseQuantity = (id) => {
    setCart(prevCart => prevCart.map(item => item.id === id ? { ...item, qty: item.qty - 1 } : item));
  };

  const getTotal = () => cart.reduce((total, item) => total + item.price * item.qty, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Sneaker Store</h1>
        <button className="cart-button" onClick={() => setCart(prevCart => [...prevCart])}>
          Cart ({cart.reduce((total, item) => total + item.qty, 0)})
        </button>
      </header>
      <main className="main">
        <section className="product-grid">
          {products.map(product => (
            <div key={product.id} className="product-card">
              <div className="product-image" style={{ background: 'linear-gradient(to right, #ff9a9e, #fad0c4)' }}></div>
              <h2>{product.name}</h2>
              <p>{product.brand}</p>
              <p>${product.price.toFixed(2)}</p>
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
                className="size-select"
              >
                <option value="">Select Size</option>
                {product.sizes.map(size => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
              <button onClick={() => addToCart(product.id)} className="add-to-cart-button">Add to Cart</button>
            </div>
          ))}
        </section>
        <aside className="cart-drawer">
          <h2>Cart</h2>
          {cart.length > 0 ? (
            <ul>
              {cart.map(item => (
                <li key={item.id} className="cart-item">
                  <span>{item.name}</span>
                  <span>{item.size}</span>
                  <span>${(item.price * item.qty).toFixed(2)}</span>
                  <button onClick={() => decreaseQuantity(item.id)} className="quantity-button">-</button>
                  <span>{item.qty}</span>
                  <button onClick={() => increaseQuantity(item.id)} className="quantity-button">+</button>
                  <button onClick={() => removeFromCart(item.id)} className="remove-button">Remove</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-state">Your cart is empty.</p>
          )}
          <p className="total">Total: ${getTotal().toFixed(2)}</p>
          <button className="checkout-button">Checkout</button>
        </aside>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Sneaker Store</p>
      </footer>
    </div>
  );
};

export default App;
