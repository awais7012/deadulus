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
              <img src="data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20width=%27640%27%20height=%27400%27%3E%3Cdefs%3E%3ClinearGradient%20id=%27g%27%20x1=%270%27%20y1=%270%27%20x2=%271%27%20y2=%271%27%3E%3Cstop%20offset=%270%27%20stop-color=%27hsl(138%252C62%25%252C58%25)%27/%3E%3Cstop%20offset=%271%27%20stop-color=%27hsl(204%252C58%25%252C42%25)%27/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width=%27640%27%20height=%27400%27%20fill=%27url(%2523g)%27/%3E%3C/svg%3E" alt={product.title} />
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
