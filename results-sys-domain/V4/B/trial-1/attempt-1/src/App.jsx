import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Fiddle Leaf Fig', light: 'Bright', price: 150, image: 'https://via.placeholder.com/150' },
  { id: 2, name: 'Snake Plant', light: 'Low', price: 30, image: 'https://via.placeholder.com/150' },
  { id: 3, name: 'Monstera', light: 'Medium', price: 75, image: 'https://via.placeholder.com/150' },
  { id: 4, name: 'Pothos', light: 'Low', price: 20, image: 'https://via.placeholder.com/150' },
  { id: 5, name: 'ZZ Plant', light: 'Low', price: 40, image: 'https://via.placeholder.com/150' },
  { id: 6, name: 'Spider Plant', light: 'Low', price: 15, image: 'https://via.placeholder.com/150' },
  { id: 7, name: 'Peace Lily', light: 'Medium', price: 50, image: 'https://via.placeholder.com/150' },
  { id: 8, name: 'Rubber Plant', light: 'Bright', price: 60, image: 'https://via.placeholder.com/150' },
];

const App = () => {
  const [cart, setCart] = useState({});
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [wishlist, setWishlist] = useState({});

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

  const toggleWishlist = (productId) => {
    setWishlist((prevWishlist) => {
      const newWishlist = { ...prevWishlist };
      if (newWishlist[productId]) {
        delete newWishlist[productId];
      } else {
        newWishlist[productId] = true;
      }
      return newWishlist;
    });
  };

  const getTotal = () => {
    return Object.values(cart).reduce((total, item) => total + item.price * item.quantity, 0);
  };

  const filteredProducts = selectedCategory ? products.filter(p => p.light === selectedCategory) : products;

  return (
    <div className="app">
      <div className="category-chips">
        {['Low', 'Medium', 'Bright'].map(category => (
          <button
            key={category}
            onClick={() => setSelectedCategory(category)}
            className={selectedCategory === category ? 'active' : ''}
          >
            {category}
          </button>
        ))}
      </div>
      <div className="product-grid">
        {filteredProducts.map(product => (
          <div key={product.id} className="product-card">
            <div className="card-header">
              <button onClick={() => toggleWishlist(product.id)}>
                Wishlist {Object.keys(wishlist).includes(product.id) ? '✓' : ''}
              </button>
            </div>
            <img src={product.image} alt={product.name} />
            <div className="card-content">
              <h3>{product.name}</h3>
              <p>Light: {product.light}</p>
              <p>Price: ${product.price}</p>
              <button onClick={() => addToCart(product)}>Add to Cart</button>
            </div>
          </div>
        ))}
      </div>
      <div className="cart-panel">
        <h2>Cart</h2>
        {Object.values(cart).map(item => (
          <div key={item.id} className="cart-item">
            <img src={item.image} alt={item.name} />
            <div className="cart-item-content">
              <h3>{item.name}</h3>
              <p>Price: ${item.price}</p>
              <div className="quantity-controls">
                <button onClick={() => removeFromCart(item.id)}>-</button>
                <span>{item.quantity}</span>
                <button onClick={() => addToCart(item)}>+</button>
              </div>
            </div>
          </div>
        ))}
        <p>Total: ${getTotal()}</p>
      </div>
    </div>
  );
};

export default App;
