import React, { useState } from 'react';
import { products } from './data';
import './index.css';

const App = () => {
  const [cart, setCart] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);

  const addToCart = (product) => {
    if (!selectedSize) return alert('Please select a size');
    const key = `${product.id}-${selectedSize}`;
    setCart((c) =>
      c.some((i) => i.key === key)
        ? c.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i))
        : [...c, { ...product, key, size: selectedSize, qty: 1 }]
    );
  };

  const removeFromCart = (key) => {
    setCart((c) => c.filter((i) => i.key !== key));
  };

  const total = cart.reduce((s, i) => s + Number(i.price) * i.qty, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Sneaker Store</h1>
        <button className="cart-button" onClick={() => setCart([])}>
          Cart ({cart.length})
        </button>
      </header>
      <main className="main">
        <section className="product-grid">
          {products.map((product) => (
            <div key={product.id} className="product-card">
              <div className="product-image">{product.brand[0]}</div>
              <h2>{product.name}</h2>
              <p>{product.brand}</p>
              <p>{product.price}</p>
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
              >
                <option value="">Select Size</option>
                {product.sizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <button onClick={() => addToCart(product)}>Add to Cart</button>
            </div>
          ))}
        </section>
      </main>
      <aside className="cart-drawer">
        <h2>Cart</h2>
        {cart.length === 0 ? (
          <p>No items in cart</p>
        ) : (
          cart.map((item) => (
            <div key={item.key} className="cart-item">
              <div className="cart-item-details">
                <div className="cart-item-image">{item.brand[0]}</div>
                <div>
                  <h3>{item.name}</h3>
                  <p>{item.size}</p>
                </div>
              </div>
              <div className="cart-item-controls">
                <button onClick={() => setCart((c) => c.map((i) => (i.key === item.key ? { ...i, qty: Math.max(i.qty - 1, 1) } : i))))}>-</button>
                <span>{item.qty}</span>
                <button onClick={() => setCart((c) => c.map((i) => (i.key === item.key ? { ...i, qty: i.qty + 1 } : i))))}>+</button>
              </div>
              <div className="cart-item-total">${(item.price * item.qty).toFixed(2)}</div>
              <button onClick={() => removeFromCart(item.key)}>Remove</button>
            </div>
          ))
        )}
        <div className="cart-total">Total: ${total.toFixed(2)}</div>
        <button>Checkout</button>
      </aside>
    </div>
  );
};

export default App;
