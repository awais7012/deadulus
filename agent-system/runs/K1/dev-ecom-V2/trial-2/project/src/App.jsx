import React, { useState } from 'react';
import { products } from './data';
import './index.css';

const App = () => {
  const [cart, setCart] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);

  const addToCart = (product) => {
    if (!selectedSize) {
      alert('Please select a size');
      return;
    }
    setCart((prevCart) =>
      prevCart.some((item) => item.id === product.id && item.size === selectedSize)
        ? prevCart.map((item) =>
            item.id === product.id && item.size === selectedSize
              ? { ...item, qty: item.qty + 1 }
              : item
          )
        : [...prevCart, { ...product, size: selectedSize, qty: 1 }]
    );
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
        <button className="cart-button" onClick={() => setCartOpen(!cartOpen)}>
          Cart ({cart.length})
        </button>
      </header>
      <main className="main">
        <h2>Products</h2>
        <div className="product-grid">
          {products.map((product) => (
            <div key={product.id} className="product-card">
              <img src="👟" alt={product.name} />
              <h3>{product.name}</h3>
              <p>{product.brand}</p>
              <p>{product.price.toFixed(2)}</p>
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
              >
                <option value="">Select size</option>
                {product.sizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => addToCart(product)}>
                Add to cart
              </button>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart-drawer">
        <h2>Cart</h2>
        {cart.length > 0 ? (
          <ul>
            {cart.map((item) => (
              <li key={item.id}>
                {item.name} - Size {item.size} - {item.qty} x ${item.price.toFixed(2)} = ${(
                  item.qty * item.price
                ).toFixed(2)}
                <button type="button" onClick={() => removeFromCart(item.id)}>
                  Remove
                </button>
                <button type="button" onClick={() => updateCartItem(item.id, item.qty - 1)}>
                  -
                </button>
                <button type="button" onClick={() => updateCartItem(item.id, item.qty + 1)}>
                  +
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Nothing here yet.</p>
        )}
        <p>Total: ${total.toFixed(2)}</p>
        <button type="button">Checkout</button>
      </aside>
    </div>
  );
};

export default App;
