import React, { useState } from 'react';
import { products } from './data';
import './index.css';

const money = (n) => '$' + Number(n ?? 0).toFixed(2);

const App = () => {
  const [cart, setCart] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);

  const addToCart = (product) => {
    if (!selectedSize) return alert('Please select a size');
    const key = product.id + '-' + selectedSize;
    setCart((c) =>
      c.some((i) => i.key === key)
        ? c.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i))
        : [...c, { ...product, key, size: selectedSize, qty: 1 }]
    );
  };

  const removeFromCart = (key) => setCart((c) => c.filter((i) => i.key !== key));

  const total = cart.reduce((s, i) => s + Number(i.price ?? 0) * i.qty, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Sneaker Store</h1>
        <button className="cart-button" onClick={() => console.log('Open cart')}>
          Cart ({cart.reduce((n, i) => n + i.qty, 0)})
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
                disabled={cart.some((i) => i.id === product.id)}
              >
                <option value="">Select size</option>
                {product.sizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <button onClick={() => addToCart(product)}>Add to cart</button>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart-panel">
        <h2>Cart</h2>
        {cart.length > 0 ? (
          <ul>
            {cart.map((item) => (
              <li key={item.key}>
                {item.name} - {item.size} - {money(item.price * item.qty)}
                <button onClick={() => removeFromCart(item.key)}>Remove</button>
              </li>
            ))}
          </ul>
        ) : (
          <p>No items in cart.</p>
        )}
        <p>Total: {money(total)}</p>
      </aside>
    </div>
  );
};

export default App;
