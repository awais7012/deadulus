import React, { useState } from 'react';
import { products } from './data';

const App = () => {
  const [cart, setCart] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);

  const addToCart = (id) => {
    if (!selectedSize) {
      alert('Please select a size before adding to cart.');
      return;
    }

    setCart((prevCart) =>
      prevCart.some(item => item.id === id)
        ? prevCart.map(item => item.id === id ? { ...item, qty: item.qty + 1 } : item)
        : [...prevCart, { id, qty: 1, size: selectedSize }]
    );
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const updateQuantity = (id, qty) => {
    setCart(prevCart =>
      prevCart.map(item => item.id === id ? { ...item, qty: qty } : item)
    );
  };

  const getTotal = () => {
    return cart.reduce((total, item) => total + item.price * item.qty, 0).toFixed(2);
  };

  return (
    <div className="container">
      <header className="header">
        <h1>Sneaker Store</h1>
        <div>
          <button className="cart-button" onClick={() => setCart(prevCart => [...prevCart])}>
            Cart
            <span className="badge">{cart.length}</span>
          </button>
        </div>
      </header>
      <section className="hero">
        <h2>Shop the latest sneakers</h2>
        <p>Find your perfect pair of sneakers today!</p>
      </section>
      <section className="product-grid">
        {products.map(product => (
          <div key={product.id} className="product-card">
            <img src={`data:image/svg+xml;utf8,${encodeURIComponent(product.visual)}`} alt={product.name} />
            <div className="details">
              <div className="name">{product.name}</div>
              <div className="detail">{product.detail}</div>
              <div className="price">${product.price.toFixed(2)}</div>
              <div className="size-select">
                {product.sizes.map(size => (
                  <button
                    key={size}
                    className={`size-select-button ${selectedSize === size ? 'selected' : ''}`}
                    onClick={() => setSelectedSize(size)}
                  >
                    {size}
                  </button>
                ))}
              </div>
              <button className="add-to-cart-button" onClick={() => addToCart(product.id)}>
                Add to Cart
              </button>
            </div>
          </div>
        ))}
      </section>
      <aside className="cart-drawer" style={{ transform: cart.length > 0 ? 'translateX(0)' : 'translateX(100%)' }}>
        <header className="cart-drawer-header">
          <h2>Cart</h2>
          <button className="close-button" onClick={() => setCart(prevCart => [...prevCart])}>Close</button>
        </header>
        <div className="cart-drawer-content">
          {cart.length > 0 ? (
            cart.map(item => (
              <div key={item.id} className="cart-drawer-item">
                <div className="cart-drawer-item-name">{item.name}</div>
                <div className="cart-drawer-item-price">${item.price.toFixed(2)}</div>
                <div className="cart-drawer-item-quantity">
                  <button onClick={() => updateQuantity(item.id, item.qty - 1)}>-</button>
                  <input type="number" value={item.qty} onChange={e => updateQuantity(item.id, parseInt(e.target.value))} />
                  <button onClick={() => updateQuantity(item.id, item.qty + 1)}>+</button>
                </div>
                <div className="cart-drawer-item-remove" onClick={() => removeFromCart(item.id)}>Remove</div>
              </div>
            ))
          ) : (
            <div className="cart-drawer-empty-state">
              <p>Your cart is empty.</p>
              <button onClick={() => setCart(prevCart => [...prevCart])}>Continue Shopping</button>
            </div>
          )}
        </div>
        <div className="cart-drawer-subtotal">
          <div className="cart-drawer-subtotal-label">Subtotal</div>
          <div className="cart-drawer-subtotal-value">${getTotal()}</div>
        </div>
        <button className="cart-drawer-checkout-button" onClick={() => alert('Thank you for your order!')}>
          Checkout
        </button>
      </aside>
      <footer className="footer">
        <p>&copy; 2023 Sneaker Store. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
