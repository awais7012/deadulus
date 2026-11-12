import React, { useState } from 'react';
import { books } from './data';
import './index.css';

const App = () => {
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [sortByPrice, setSortByPrice] = useState(false);

  const addToCart = (book) => {
    setCart((prevCart) => {
      const existingItem = prevCart.find((item) => item.id === book.id);
      if (existingItem) {
        return prevCart.map((item) => (item.id === book.id ? { ...item, quantity: item.quantity + 1 } : item));
      } else {
        return [...prevCart, { ...book, quantity: 1 }];
      }
    });
  };

  const removeFromCart = (bookId) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== bookId));
  };

  const toggleSortByPrice = () => {
    setSortByPrice((prev) => !prev);
  };

  const filteredBooks = books.filter((book) => 
    book.title.toLowerCase().includes(search.toLowerCase()) || 
    book.author.toLowerCase().includes(search.toLowerCase())
  );

  const sortedBooks = sortByPrice ? [...filteredBooks].sort((a, b) => a.price - b.price) : filteredBooks;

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
        <button onClick={toggleSortByPrice}>
          {sortByPrice ? 'Sort by price (low to high)' : 'Sort by price (high to low)'}
        </button>
      </header>
      <main className="main">
        <div className="product-grid">
          {sortedBooks.map((book) => (
            <div key={book.id} className="product-card">
              <img src={`data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2L2 22h20L12 2z"/></svg>`} alt={book.title} />
              <h2>{book.title}</h2>
              <p>{book.author}</p>
              <p>{book.genre}</p>
              <p>{book.rating} stars</p>
              <p>${book.price.toFixed(2)}</p>
              <button onClick={() => addToCart(book)}>Add to Cart</button>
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
                {item.title} x {item.quantity} - ${item.price * item.quantity.toFixed(2)}
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
              </li>
            ))}
          </ul>
        ) : (
          <p>No items in cart</p>
        )}
        <p>Total: ${cart.reduce((total, item) => total + item.price * item.quantity, 0).toFixed(2)}</p>
      </aside>
    </div>
  );
};

export default App;
