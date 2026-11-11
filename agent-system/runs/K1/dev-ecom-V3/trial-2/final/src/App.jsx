import React, { useState } from 'react';
import { books } from './data';
import './index.css';

function App() {
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('title');

  const add = (book) => {
    setCart((prevCart) =>
      prevCart.some((item) => item.id === book.id)
        ? prevCart.map((item) => (item.id === book.id ? { ...item, qty: item.qty + 1 } : item))
        : [...prevCart, { ...book, qty: 1 }]
    );
  };

  const remove = (id) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== id));
  };

  const update = (id, qty) => {
    setCart((prevCart) =>
      prevCart.map((item) => (item.id === id ? { ...item, qty: Math.max(1, qty) } : item))
    );
  };

  const filteredBooks = books
    .filter((book) => book.title.toLowerCase().includes(search.toLowerCase()) || book.author.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => (sort === 'title' ? a.title.localeCompare(b.title) : a.price - b.price));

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
        <button onClick={() => setSort(sort === 'title' ? 'price' : 'title')}>
          {sort === 'title' ? 'Sort by Price' : 'Sort by Title'}
        </button>
        <button className="cart-button" onClick={() => console.log('Open cart')}>
          Cart ({cart.reduce((total, item) => total + item.qty, 0)})
        </button>
      </header>
      <main className="main">
        <div className="book-grid">
          {filteredBooks.map((book) => (
            <div key={book.id} className="book-card">
              <div className="book-image">📚</div>
              <h2>{book.title}</h2>
              <p>{book.author}</p>
              <p>{book.genre}</p>
              <p>{book.rating}★</p>
              <p>${book.price.toFixed(2)}</p>
              <button onClick={() => add(book)}>Add to Cart</button>
            </div>
          ))}
        </div>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Bookstore</p>
      </footer>
    </div>
  );
}

export default App;
