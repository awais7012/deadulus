import React, { useState } from 'react';
import { products } from './data';
import './index.css';

const App = () => {
  const [cart, setCart] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);
  const [showCart, setShowCart] = useState(false);

  const addToCart = (product) => {
    if (!selectedSize) {
      alert('Please select a size');
      return;
    }
    setCart((prevCart) => {
      const existingItem = prevCart.find((item) => item.id === product.id);
      if (existingItem) {
        return prevCart.map((item) =>
          item.id === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      } else {
        return [...prevCart, { ...product, qty: 1, size: selectedSize }];
      }
    });
    setSelectedSize(null);
  };

  const removeFromCart = (id) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== id));
  };

  const updateCartItem = (id, qty) => {
    setCart((prevCart) =>
      prevCart.map((item) =>
        item.id === id ? { ...item, qty: Math.max(1, qty) } : item
      )
    );
  };

  const total = cart.reduce((acc, item) => acc + item.qty * item.price, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Sneaker Store</h1>
        <button className="cart-button" onClick={() => setShowCart(!showCart)}>
          Cart ({cart.length})
        </button>
      </header>
      <main className="main">
        <h2>Products</h2>
        <div className="product-grid">
          {products.map((product) => (
            <div key={product.id} className="product-card">
              <div className="product-image">👟</div>
              <h3>{product.name}</h3>
              <p>{product.brand}</p>
              <p>{money(product.price)}</p>
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
                disabled={selectedSize === product.sizes[0]}
              >
                {product.sizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => addToCart(product)}>
                Add to Cart
              </button>
            </div>
          ))}
        </div>
      </main>
      {showCart && (
        <div className="cart-drawer">
          <h2>Cart</h2>
          {cart.length > 0 ? (
            <ul>
              {cart.map((item) => (
                <li key={item.id}>
                  {item.name} - {item.size} - {money(item.price)} x {item.qty} = {money(item.qty * item.price)}
                  <button type="button" onClick={() => removeFromCart(item.id)}>
                    Remove
                  </button>
                  <div>
                    <button type="button" onClick={() => updateCartItem(item.id, item.qty - 1)}>-</button>
                    <span>{item.qty}</span>
                    <button type="button" onClick={() => updateCartItem(item.id, item.qty + 1)}>+</button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nothing here yet.</p>
          )}
          <p>Total: {money(total)}</p>
          <button type="button" onClick={() => alert('Thank you for your order!')}>
            Checkout
          </button>
        </div>
      )}
    </div>
  );
};

const money = (n) => '$' + Number(n ?? 0).toFixed(2);

export default App;
