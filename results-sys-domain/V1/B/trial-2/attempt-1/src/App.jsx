import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Espresso', roast: 'Dark', weight: '100g', price: 12.99, image: 'https://via.placeholder.com/150' },
  { id: 2, name: 'Cappuccino', roast: 'Medium', weight: '200g', price: 14.99, image: 'https://via.placeholder.com/150' },
  { id: 3, name: 'Latte', roast: 'Light', weight: '250g', price: 15.99, image: 'https://via.placeholder.com/150' },
  { id: 4, name: 'Americano', roast: 'Medium', weight: '300g', price: 13.99, image: 'https://via.placeholder.com/150' },
  { id: 5, name: 'Mocha', roast: 'Dark', weight: '150g', price: 16.99, image: 'https://via.placeholder.com/150' },
  { id: 6, name: 'Flat White', roast: 'Medium', weight: '200g', price: 14.99, image: 'https://via.placeholder.com/150' },
  { id: 7, name: 'Cafe au Lait', roast: 'Light', weight: '250g', price: 15.99, image: 'https://via.placeholder.com/150' },
  { id: 8, name: 'Espresso Macchiato', roast: 'Medium', weight: '100g', price: 12.99, image: 'https://via.placeholder.com/150' },
];

const App = () => {
  const [cart, setCart] = useState({});
  const [filter, setFilter] = useState('All');

  const addToCart = (product) => {
    setCart((prevCart) => {
      const newCart = { ...prevCart };
      if (newCart[product.id]) {
        newCart[product.id].quantity += 1;
      } else {
        newCart[product.id] = { ...product, quantity: 1 };
      }
      return newCart;
    });
  };

  const removeFromCart = (productId) => {
    setCart((prevCart) => {
      const newCart = { ...prevCart };
      if (newCart[productId].quantity > 1) {
        newCart[productId].quantity -= 1;
      } else {
        delete newCart[productId];
      }
      return newCart;
    });
  };

  const clearCart = () => {
    setCart({});
  };

  const getTotal = () => {
    return Object.values(cart).reduce((total, item) => total + item.price * item.quantity, 0);
  };

  const filteredProducts = products.filter((product) => filter === 'All' || product.roast === filter);

  return (
    <div className="App">
      <div className="filter-chips">
        <button onClick={() => setFilter('All')} className={filter === 'All' ? 'active' : ''}>All</button>
        <button onClick={() => setFilter('Light')} className={filter === 'Light' ? 'active' : ''}>Light</button>
        <button onClick={() => setFilter('Medium')} className={filter === 'Medium' ? 'active' : ''}>Medium</button>
        <button onClick={() => setFilter('Dark')} className={filter === 'Dark' ? 'active' : ''}>Dark</button>
      </div>
      <div className="product-grid">
        {filteredProducts.map((product) => (
          <div key={product.id} className="product-card">
            <img src={product.image} alt={product.name} />
            <h3>{product.name}</h3>
            <p>{product.roast} Roast</p>
            <p>{product.weight}</p>
            <p>${product.price}</p>
            <button onClick={() => addToCart(product)}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart-panel">
        <h2>Cart</h2>
        {Object.values(cart).map((item) => (
          <div key={item.id} className="cart-item">
            <img src={item.image} alt={item.name} />
            <h3>{item.name}</h3>
            <p>{item.roast} Roast</p>
            <p>{item.weight}</p>
            <p>${item.price}</p>
            <div className="quantity-controls">
              <button onClick={() => removeFromCart(item.id)}>-</button>
              <span>{item.quantity}</span>
              <button onClick={() => addToCart(item)}>+</button>
            </div>
            <button onClick={() => removeFromCart(item.id)}>Remove</button>
          </div>
        ))}
        <p>Total: ${getTotal()}</p>
        <button onClick={clearCart}>Clear Cart</button>
      </div>
    </div>
  );
};

export default App;
