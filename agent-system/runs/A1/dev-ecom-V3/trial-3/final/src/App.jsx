import React, { useState } from 'react';
import { products } from './data';

const App = () => {
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [sortByPrice, setSortByPrice] = useState(false);

  const addToCart = (id) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.id === id);
      if (existingItem) {
        return prevCart.map(item => 
          item.id === id ? { ...item, qty: item.qty + 1 } : item
        );
      } else {
        return [...prevCart, { id, qty: 1 }];
      }
    });
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const handleSearchChange = (event) => {
    setSearch(event.target.value);
  };

  const handleSortByPriceChange = () => {
    setSortByPrice(prevState => !prevState);
  };

  const filteredProducts = products
    .filter(product => 
      product.title.toLowerCase().includes(search.toLowerCase()) ||
      product.author.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => sortByPrice ? a.price - b.price : 0);

  return (
    <div className="App">
      <header className="header">
        <h1>Bookstore</h1>
        <div className="search">
          <input
            type="text"
            placeholder="Search by title or author"
            value={search}
            onChange={handleSearchChange}
          />
          <button onClick={handleSortByPriceChange}>
            {sortByPrice ? 'Sort by price (high to low)' : 'Sort by price (low to high)'}
          </button>
        </div>
        <button className="cart-button" onClick={() => console.log(cart)}>
          Cart ({cart.reduce((total, item) => total + item.qty, 0)})
        </button>
      </header>
      <main className="main">
        <div className="product-grid">
          {filteredProducts.map(product => (
            <div key={product.id} className="product-card">
              <div style={{ background: 'linear-gradient(to right, #ff9a9e, #fad0c4)', padding: '16px', borderRadius: '4px 4px 0 0' }}>
                <span role="img" aria-label="Book">📚</span>
              </div>
              <h2>{product.title}</h2>
              <p>{product.author}</p>
              <p>{product.genre}</p>
              <p>{product.rating} stars</p>
              <p>${product.price.toFixed(2)}</p>
              <button onClick={() => addToCart(product.id)}>Add to cart</button>
            </div>
          ))}
        </div>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Bookstore</p>
      </footer>
    </div>
  );
};

export default App;
