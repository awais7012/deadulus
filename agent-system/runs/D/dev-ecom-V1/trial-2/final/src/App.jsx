import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Espresso', roast: 'Dark', weight: '100g', price: 12.99 },
  { id: 2, name: 'Americano', roast: 'Medium', weight: '200g', price: 8.99 },
  { id: 3, name: 'Cappuccino', roast: 'Light', weight: '150g', price: 10.99 },
  { id: 4, name: 'Latte', roast: 'Medium', weight: '250g', price: 11.99 },
  { id: 5, name: 'Mocha', roast: 'Dark', weight: '120g', price: 13.99 },
  { id: 6, name: 'Flat White', roast: 'Light', weight: '180g', price: 9.99 },
  { id: 7, name: 'Cafe au Lait', roast: 'Medium', weight: '220g', price: 10.99 },
  { id: 8, name: 'Espresso Macchiato', roast: 'Dark', weight: '110g', price: 12.99 },
];

const App = () => {
  const [cart, setCart] = useState([]);
  const [filter, setFilter] = useState('All');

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

  const increaseQuantity = (productId) => {
    setCart(
      cart.map((item) =>
        item.id === productId ? { ...item, quantity: item.quantity + 1 } : item
      )
    );
  };

  const decreaseQuantity = (productId) => {
    setCart(
      cart.map((item) =>
        item.id === productId && item.quantity > 1
          ? { ...item, quantity: item.quantity - 1 }
          : item
      )
    );
  };

  const filteredProducts = products.filter((product) =>
    filter === 'All' ? true : product.roast === filter
  );

  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0).toFixed(2);

  return (
    <div className="app">
      <header className="header">
        <h1>Coffee Corner</h1>
        <div className="filter">
          <button onClick={() => setFilter('All')} disabled={filter === 'All'}>All</button>
          <button onClick={() => setFilter('Light')} disabled={filter === 'Light'}>Light</button>
          <button onClick={() => setFilter('Medium')} disabled={filter === 'Medium'}>Medium</button>
          <button onClick={() => setFilter('Dark')} disabled={filter === 'Dark'}>Dark</button>
        </div>
        <button className="cart-button" onClick={() => console.log('Open cart')}>
          Cart ({cart.length})
        </button>
      </header>
      <main className="main">
        <section className="hero">
          <h2>Welcome to Coffee Corner</h2>
          <p>Enjoy the best coffee in town</p>
        </section>
        <section className="product-grid">
          {filteredProducts.map((product) => (
            <div key={product.id} className="product-card">
              <div className="image" style={{ background: `linear-gradient(to right, #f7f7f7, #e7e7e7)` }}></div>
              <h3>{product.name}</h3>
              <p>{product.roast} roast</p>
              <p>${product.price.toFixed(2)}</p>
              <button onClick={() => addToCart(product)}>Add to cart</button>
            </div>
          ))}
        </section>
      </main>
      <aside className="cart-drawer">
        <div className="cart-header">
          <h3>Cart</h3>
        </div>
        <ul className="cart-items">
          {cart.map((item) => (
            <li key={item.id} className="cart-item">
              <div className="item-details">
                <h4>{item.name}</h4>
                <p>${item.price.toFixed(2)}</p>
              </div>
              <div className="item-controls">
                <button onClick={() => decreaseQuantity(item.id)}>-</button>
                <span>{item.quantity}</span>
                <button onClick={() => increaseQuantity(item.id)}>+</button>
              </div>
              <button onClick={() => removeFromCart(item.id)}>Remove</button>
            </li>
          ))}
        </ul>
        <div className="cart-total">
          <p>Subtotal: ${subtotal}</p>
        </div>
        <button className="checkout-button">Checkout</button>
      </aside>
      <footer className="footer">
        <a href="#">Privacy Policy</a>
        <a href="#">Terms of Service</a>
      </footer>
    </div>
  );
};

export default App;
