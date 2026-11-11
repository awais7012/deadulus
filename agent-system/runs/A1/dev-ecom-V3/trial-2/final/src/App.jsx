import React, { useState } from 'react';
import products from './data';

const App = () => {
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [sortByPrice, setSortByPrice] = useState(false);

  const addToCart = (id) => {
    setCart(prevCart => prevCart.some(item => item.id === id) 
      ? prevCart.map(item => item.id === id ? { ...item, qty: item.qty + 1 } : item) 
      : [...prevCart, { id, qty: 1 }]);
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const handleSearch = (e) => {
    setSearch(e.target.value);
  };

  const handleSort = () => {
    setSortByPrice(prevSort => !prevSort);
  };

  const filteredProducts = products.filter(product => 
    product.title.toLowerCase().includes(search.toLowerCase()) || 
    product.author.toLowerCase().includes(search.toLowerCase())
  );

  const sortedProducts = sortByPrice ? 
    filteredProducts.sort((a, b) => a.price - b.price) : 
    filteredProducts;

  return (
    <div className="app">
      <header className="header">
        <h1>Bookstore</h1>
        <input type="text" placeholder="Search by title or author" value={search} onChange={handleSearch} />
        <button onClick={handleSort}>
          {sortByPrice ? 'Sort by price (low to high)' : 'Sort by price (high to low)'}
        </button>
        <button className="cart-button" onClick={() => console.log('Open cart')}>
          Cart ({cart.reduce((total, item) => total + item.qty, 0)})
        </button>
      </header>
      <main className="main">
        <div className="product-grid">
          {sortedProducts.map(product => (
            <div key={product.id} className="product-card">
              <div className="product-image">{product.image}</div>
              <h2>{product.title}</h2>
              <p>{product.author}</p>
              <p>{product.genre}</p>
              <p>{product.rating}★</p>
              <p>${product.price.toFixed(2)}</p>
              <button onClick={() => addToCart(product.id)}>Add to cart</button>
            </div>
          ))}
        </div>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Bookstore. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
