import React, { useState } from 'react';
import { books } from './data';
import './index.css';

const App = () => {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('title');
  const [cart, setCart] = useState([]);

  const filteredBooks = books.filter(book => 
    book.title.toLowerCase().includes(search.toLowerCase()) ||
    book.author.toLowerCase().includes(search.toLowerCase())
  );

  const sortedBooks = filteredBooks.sort((a, b) => 
    sort === 'title' ? a.title.localeCompare(b.title) : a.price - b.price
  );

  const addToCart = (book) => {
    setCart(prevCart => 
      prevCart.some(item => item.id === book.id) 
        ? prevCart.map(item => item.id === book.id ? { ...item, qty: item.qty + 1 } : item) 
        : [...prevCart, { ...book, qty: 1 }]
    );
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const updateCartItemQty = (id, qty) => {
    setCart(prevCart => 
      prevCart.map(item => item.id === id ? { ...item, qty: Math.max(1, qty) } : item)
    );
  };

  const total = cart.reduce((acc, item) => acc + item.price * item.qty, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Bookstore</h1>
        <input
          type="text"
          placeholder="Search by title or author"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button onClick={() => setSort(prevSort => prevSort === 'title' ? 'price' : 'title')}>
          {sort === 'title' ? 'Sort by Price' : 'Sort by Title'}
        </button>
        <button className="cart-button" onClick={() => console.log('Open cart')}>
          Cart ({cart.reduce((acc, item) => acc + item.qty, 0)})
        </button>
      </header>
      <main className="main">
        <div className="book-grid">
          {sortedBooks.map(book => (
            <div key={book.id} className="book-card">
              <div className="book-image">📚</div>
              <h2>{book.title}</h2>
              <p>{book.author}</p>
              <p>{book.genre}</p>
              <p>{book.rating}★</p>
              <p>${book.price.toFixed(2)}</p>
              <button onClick={() => addToCart(book)}>Add to Cart</button>
            </div>
          ))}
        </div>
      </main>
      <footer className="footer">
        <p>© 2023 Bookstore. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
