import React, { useState } from 'react';
import books from './data';

const App = () => {
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('title');

  const add = (book) => {
    setCart((c) => {
      const existing = c.find((item) => item.id === book.id);
      if (existing) {
        return c.map((item) => (item.id === book.id ? { ...item, qty: item.qty + 1 } : item));
      } else {
        return [...c, { ...book, qty: 1 }];
      }
    });
  };

  const remove = (id) => {
    setCart((c) => c.filter((item) => item.id !== id));
  };

  const filteredBooks = books
    .filter((book) => book.title.toLowerCase().includes(search.toLowerCase()) || book.author.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => (sort === 'title' ? a.title.localeCompare(b.title) : a.price - b.price));

  const total = cart.reduce((acc, item) => acc + item.qty * item.price, 0);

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
        <button onClick={() => setSort((prev) => (prev === 'title' ? 'price' : 'title'))}>
          Sort by {sort === 'title' ? 'Price' : 'Title'}
        </button>
      </header>
      <main className="main">
        <div className="book-grid">
          {filteredBooks.map((book) => (
            <div key={book.id} className="book-card">
              <h2>{book.title}</h2>
              <p>{book.author}</p>
              <p>{book.genre}</p>
              <p>{book.rating}★</p>
              <p>${book.price}</p>
              <button onClick={() => add(book)}>Add to Cart</button>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart">
        <h2>Cart</h2>
        {cart.length > 0 ? (
          <ul>
            {cart.map((item) => (
              <li key={item.id}>
                {item.title} x {item.qty} - ${item.qty * item.price}
                <button onClick={() => remove(item.id)}>Remove</button>
              </li>
            ))}
          </ul>
        ) : (
          <p>No items in cart</p>
        )}
        <p>Total: ${total.toFixed(2)}</p>
      </aside>
    </div>
  );
};

export default App;
