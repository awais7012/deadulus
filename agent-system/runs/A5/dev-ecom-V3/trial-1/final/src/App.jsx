import React, { useState } from 'react';
import { products } from './data';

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

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
  };

  const handleSortByPriceChange = () => {
    setSortByPrice(prevSort => !prevSort);
  };

  const filteredProducts = products.filter(product => 
    product.title.toLowerCase().includes(search.toLowerCase()) ||
    product.author.toLowerCase().includes(search.toLowerCase())
  );

  const sortedProducts = sortByPrice 
    ? [...filteredProducts].sort((a, b) => a.price - b.price)
    : filteredProducts;

  const subtotal = cart.reduce((acc, item) => acc + item.qty * products.find(p => p.id === item.id).price, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Bookstore</h1>
        <div className="search">
          <input type="text" value={search} onChange={handleSearchChange} placeholder="Search by title or author" />
        </div>
        <button onClick={handleSortByPriceChange}>
          {sortByPrice ? 'Sort by Price (Low to High)' : 'Sort by Price (High to Low)'}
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
              <button onClick={() => addToCart(product.id)}>Add to Cart</button>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart">
        <h2>Cart</h2>
        {cart.length > 0 ? (
          <ul>
            {cart.map(item => (
              <li key={item.id}>
                {products.find(p => p.id === item.id).title} x {item.qty}
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Your cart is empty.</p>
        )}
        <p>Subtotal: ${subtotal.toFixed(2)}</p>
        <button>Checkout</button>
      </aside>
    </div>
  );
};

export default App;
