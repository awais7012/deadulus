import React, { useState } from 'react';
import { products } from './data';
import './App.css';

const App = () => {
  const [cart, setCart] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);

  const addToCart = (id) => {
    if (!selectedSize) {
      alert('Please select a size before adding to cart.');
      return;
    }

    setCart(prevCart =>
      prevCart.some(item => item.id === id)
        ? prevCart.map(item => (item.id === id ? { ...item, qty: item.qty + 1 } : item))
        : [...prevCart, { id, qty: 1, size: selectedSize }]
    );
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const increaseQuantity = (id) => {
    setCart(prevCart =>
      prevCart.map(item => (item.id === id ? { ...item, qty: item.qty + 1 } : item))
    );
  };

  const decreaseQuantity = (id) => {
    setCart(prevCart =>
      prevCart.map(item => (item.id === id ? { ...item, qty: item.qty - 1 } : item))
    );
  };

  const getTotal = () => {
    return cart.reduce((total, item) => total + item.qty * item.price, 0);
  };

  return (
    <div className="App">
      <header className="header">
        <h1 className="store-name">Sneaker Store</h1>
        <div className="cart">
          <button className="cart-button" onClick={() => setCart([])}>
            Cart ({cart.length})
          </button>
        </div>
      </header>
      <main className="main">
        <div className="product-grid">
          {products.map(product => (
            <div key={product.id} className="product-card">
              <div className="product-image">{product.visual}</div>
              <h2 className="product-name">{product.name}</h2>
              <p className="product-detail">{product.detail}</p>
              <p className="product-price">${product.price.toFixed(2)}</p>
              <select
                className="product-size"
                value={selectedSize}
                onChange={e => setSelectedSize(e.target.value)}
              >
                <option value="">Select Size</option>
                {product.sizes.map(size => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <button
                className="add-to-cart-button"
                onClick={() => addToCart(product.id)}
              >
                Add to Cart
              </button>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart-drawer">
        <h2 className="cart-title">Cart</h2>
        {cart.length > 0 ? (
          <ul className="cart-items">
            {cart.map(item => (
              <li key={item.id} className="cart-item">
                <div className="cart-item-details">
                  <span className="cart-item-name">{item.name}</span>
                  <span className="cart-item-size">Size: {item.size}</span>
                </div>
                <div className="cart-item-quantity">
                  <button
                    className="quantity-button"
                    onClick={() => decreaseQuantity(item.id)}
                  >
                    -
                  </button>
                  <span className="quantity">{item.qty}</span>
                  <button
                    className="quantity-button"
                    onClick={() => increaseQuantity(item.id)}
                  >
                    +
                  </button>
                </div>
                <span className="cart-item-total">
                  ${item.qty * item.price.toFixed(2)}
                </span>
                <button
                  className="remove-button"
                  onClick={() => removeFromCart(item.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="cart-empty">No items in cart</div>
        )}
        <div className="cart-total">
          <span>Subtotal:</span>
          <span>${getTotal().toFixed(2)}</span>
        </div>
        <button className="checkout-button">Checkout</button>
      </aside>
    </div>
  );
};

export default App;
