import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Fiddle Leaf Fig', light: 'Bright', price: 150, image: 'https://via.placeholder.com/150' },
  { id: 2, name: 'Snake Plant', light: 'Low', price: 20, image: 'https://via.placeholder.com/150' },
  { id: 3, name: 'Monstera', light: 'Medium', price: 75, image: 'https://via.placeholder.com/150' },
  { id: 4, name: 'Pothos', light: 'Low', price: 15, image: 'https://via.placeholder.com/150' },
  { id: 5, name: 'Peace Lily', light: 'Low', price: 30, image: 'https://via.placeholder.com/150' },
  { id: 6, name: 'ZZ Plant', light: 'Low', price: 25, image: 'https://via.placeholder.com/150' },
  { id: 7, name: 'Spider Plant', light: 'Low', price: 10, image: 'https://via.placeholder.com/150' },
  { id: 8, name: 'Rubber Plant', light: 'Medium', price: 50, image: 'https://via.placeholder.com/150' },
];

const categories = ['All', 'Low Light', 'Medium Light', 'Bright Light'];

const App = () => {
  const [cart, setCart] = useState({});
  const [selectedCategory, setSelectedCategory] = useState('All');

  const addToCart = (product) => {
    setCart((prevCart) => {
      const updatedCart = { ...prevCart };
      if (updatedCart[product.id]) {
        updatedCart[product.id].quantity += 1;
      } else {
        updatedCart[product.id] = { ...product, quantity: 1 };
      }
      return updatedCart;
    });
  };

  const removeFromCart = (productId) => {
    setCart((prevCart) => {
      const updatedCart = { ...prevCart };
      if (updatedCart[productId].quantity > 1) {
        updatedCart[productId].quantity -= 1;
      } else {
        delete updatedCart[productId];
      }
      return updatedCart;
    });
  };

  const toggleWishlist = (productId) => {
    // Implement wishlist logic here
  };

  const filteredProducts = products.filter((product) => {
    if (selectedCategory === 'All') return true;
    return product.light === selectedCategory;
  });

  const total = Object.values(cart).reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Plant Shop</h1>
        <div className="category-chips">
          {categories.map((category) => (
            <button
              key={category}
              className={`category-chip ${selectedCategory === category ? 'active' : ''}`}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </header>
      <main className="main">
        <div className="product-grid">
          {filteredProducts.map((product) => (
            <div key={product.id} className="product-card">
              <div className="card-header">
                <button className="wishlist-heart" onClick={() => toggleWishlist(product.id)}>
                  ❤️ {0} {/* Wishlist count */}
                </button>
              </div>
              <img src={product.image} alt={product.name} />
              <h3>{product.name}</h3>
              <p>Light: {product.light}</p>
              <p>Price: ${product.price}</p>
              <button onClick={() => addToCart(product)}>Add to Cart</button>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart-panel">
        <h2>Cart</h2>
        {Object.values(cart).map((item) => (
          <div key={item.id} className="cart-item">
            <img src={item.image} alt={item.name} />
            <h3>{item.name}</h3>
            <p>Price: ${item.price}</p>
            <div className="quantity-controls">
              <button onClick={() => removeFromCart(item.id)}>-</button>
              <span>{item.quantity}</span>
              <button onClick={() => addToCart(item)}>+</button>
            </div>
            <button onClick={() => removeFromCart(item.id)}>Remove</button>
          </div>
        ))}
        <p>Total: ${total}</p>
      </aside>
    </div>
  );
};

export default App;
