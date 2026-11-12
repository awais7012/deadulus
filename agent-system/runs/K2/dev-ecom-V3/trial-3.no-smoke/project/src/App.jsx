import React, { useState } from 'react';
import { books } from './data';
import './index.css';

const App = () => {
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('title');

  const addToCart = (book) => {
    setCart((prevCart) => {
      const existingItem = prevCart.find((item) => item.id === book.id);
      if (existingItem) {
        return prevCart.map((item) => (item.id === book.id ? { ...item, qty: item.qty + 1 } : item));
      } else {
        return [...prevCart, { ...book, qty: 1 }];
      }
    });
  };

  const removeFromCart = (id) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== id));
  };

  const handleSearchChange = (event) => {
    setSearch(event.target.value);
  };

  const handleSortChange = () => {
    setSort(sort === 'title' ? 'price' : 'title');
  };

  const filteredBooks = books.filter((book) => 
    book.title.toLowerCase().includes(search.toLowerCase()) || 
    book.author.toLowerCase().includes(search.toLowerCase())
  );

  const sortedBooks = filteredBooks.sort((a, b) => {
    if (sort === 'title') {
      return a.title.localeCompare(b.title);
    } else {
      return a.price - b.price;
    }
  });

  return (
    <div className="app">
      <header className="header">
        <h1>Bookstore</h1>
        <input type="text" placeholder="Search..." value={search} onChange={handleSearchChange} />
        <button onClick={handleSortChange}>
          {sort === 'title' ? 'Sort by Price' : 'Sort by Title'}
        </button>
        <div className="cart">
          Cart ({cart.reduce((total, item) => total + item.qty, 0)})
        </div>
      </header>
      <main className="main">
        <div className="product-grid">
          {sortedBooks.map((book) => (
            <div key={book.id} className="product-card">
              <img src={`data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><text x="50%" y="50%" font-size="16" fill="black" text-anchor="middle" alignment-baseline="middle">${book.title}</text></svg>`} alt={book.title} />
              <h3>{book.title}</h3>
              <p>{book.author}</p>
              <p>{book.genre}</p>
              <p>{book.rating}★</p>
              <p>${book.price.toFixed(2)}</p>
              <button onClick={() => addToCart(book)}>Add to Cart</button>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart-panel">
        <h2>Cart</h2>
        {cart.length > 0 ? (
          <ul>
            {cart.map((item) => (
              <li key={item.id}>
                {item.title} x {item.qty} = ${item.qty * item.price.toFixed(2)}
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
              </li>
            ))}
          </ul>
        ) : (
          <p>No items in cart.</p>
        )}
        <p>Total: ${cart.reduce((total, item) => total + item.qty * item.price, 0).toFixed(2)}</p>
      </aside>
    </div>
  );
};

export default App;
