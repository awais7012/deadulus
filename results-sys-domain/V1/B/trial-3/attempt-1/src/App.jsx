import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Espresso', roast: 'dark', weight: '100g', price: 12.99, image: 'https://via.placeholder.com/150' },
  { id: 2, name: 'Cappuccino', roast: 'medium', weight: '200g', price: 14.99, image: 'https://via.placeholder.com/150' },
  { id: 3, name: 'Latte', roast: 'light', weight: '250g', price: 16.99, image: 'https://via.placeholder.com/150' },
  { id: 4, name: 'Americano', roast: 'dark', weight: '150g', price: 11.99, image: 'https://via.placeholder.com/150' },
  { id: 5, name: 'Mocha', roast: 'medium', weight: '200g', price: 13.99, image: 'https://via.placeholder.com/150' },
  { id: 6, name: 'Flat White', roast: 'light', weight: '250g', price: 15.99, image: 'https://via.placeholder.com/150' },
  { id: 7, name: 'Espresso Macchiato', roast: 'dark', weight: '100g', price: 12.99, image: 'https://via.placeholder.com/150' },
  { id: 8, name: 'Cafe au Lait', roast: 'medium', weight: '200g', price: 14.99, image: 'https://via.placeholder.com/150' },
];

const App = () => {
  const [cart, setCart] = useState({});
  const [filter, setFilter] = useState('all');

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

  const filteredProducts = products.filter((product) =>
    filter === 'all' || product.roast === filter
  );

  const total = Object.values(cart).reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="app">
      <div className="filter-chips">
        <button onClick={() => setFilter('all')} className={filter === 'all' ? 'active' : ''}>All</button>
        <button onClick={() => setFilter('light')} className={filter === 'light' ? 'active' : ''}>Light</button>
        <button onClick={() => setFilter('medium')} className={filter === 'medium' ? 'active' : ''}>Medium</button>
        <button onClick={() => setFilter('dark')} className={filter === 'dark' ? 'active' : ''}>Dark</button>
      </div>
      <div className="product-grid">
        {filteredProducts.map((product) => (
          <div key={product.id} className="product-card">
            <img src={product.image} alt={product.name} />
            <h3>{product.name}</h3>
            <p>Roast: {product.roast}</p>
            <p>Weight: {product.weight}</p>
            <p>Price: ${product.price}</p>
            <button onClick={() => addToCart(product)}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart-panel">
        <h2>Cart</h2>
        <ul>
          {Object.values(cart).map((item) => (
            <li key={item.id}>
              {item.name} x {item.quantity} - ${item.price * item.quantity}
              <button onClick={() => removeFromCart(item.id)}>Remove</button>
            </li>
          ))}
        </ul>
        <p>Total: ${total}</p>
        <button onClick={clearCart}>Clear Cart</button>
      </div>
    </div>
  );
};

export default App;
