import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Sunflower', light: 'Bright', price: 10, image: '/sunflower.jpg' },
  { id: 2, name: 'Peony', light: 'Medium', price: 15, image: '/peony.jpg' },
  { id: 3, name: 'Palm', light: 'Low', price: 20, image: '/palm.jpg' },
  { id: 4, name: 'Rose', light: 'Medium', price: 25, image: '/rose.jpg' },
  { id: 5, name: 'Cactus', light: 'Low', price: 10, image: '/cactus.jpg' },
  { id: 6, name: 'Tulip', light: 'Medium', price: 15, image: '/tulip.jpg' },
  { id: 7, name: 'Fern', light: 'Low', price: 20, image: '/fern.jpg' },
  { id: 8, name: 'Daisy', light: 'Medium', price: 25, image: '/daisy.jpg' },
];

const categories = ['All', 'Low Light', 'Medium Light', 'Bright Light'];

function App() {
  const [cart, setCart] = useState({});
  const [wishlist, setWishlist] = useState({});
  const [selectedCategory, setSelectedCategory] = useState('All');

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

  const filteredProducts = products.filter((product) => {
    if (selectedCategory === 'All') return true;
    return product.light === selectedCategory;
  });

  const total = Object.values(cart).reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="App">
      <header className="App-header">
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
      <main className="App-main">
        <div className="product-grid">
          {filteredProducts.map((product) => (
            <div key={product.id} className="product-card">
              <div className="card-header">
                <button
                  className="wishlist-button"
                  onClick={() => toggleWishlist(product.id)}
                >
                  Wishlist {Object.keys(wishlist).includes(product.id) ? '❤️' : ''}
                </button>
              </div>
              <img src={product.image} alt={product.name} className="product-image" />
              <div className="product-info">
                <h3>{product.name}</h3>
                <p>Light: {product.light}</p>
                <p>Price: ${product.price}</p>
                <button onClick={() => addToCart(product)}>Add to Cart</button>
              </div>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart-panel">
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
      </aside>
    </div>
  );
}

export default App;
