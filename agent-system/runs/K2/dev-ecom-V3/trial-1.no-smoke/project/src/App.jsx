import React, { useState } from 'react';
import { books } from './data';
import './index.css';

const App = () => {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('asc');
  const [cart, setCart] = useState([]);

  const filteredBooks = books.filter(book => 
    book.title.toLowerCase().includes(search.toLowerCase()) || 
    book.author.toLowerCase().includes(search.toLowerCase())
  );

  const sortedBooks = filteredBooks.sort((a, b) => 
    sort === 'asc' ? a.price - b.price : b.price - a.price
  );

  const addToCart = (book) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.id === book.id);
      if (existingItem) {
        return prevCart.map(item => 
          item.id === book.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      } else {
        return [...prevCart, { ...book, quantity: 1 }];
      }
    });
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Bookstore</h1>
        <input 
          type="text" 
          placeholder="Search by title or author" 
          value={search} 
          onChange={e => setSearch(e.target.value)} 
        />
        <button onClick={() => setSort(prevSort => prevSort === 'asc' ? 'desc' : 'asc')}>
          {sort === 'asc' ? 'Sort by Price (Low to High)' : 'Sort by Price (High to Low)'}
        </button>
      </header>
      <main className="main">
        <div className="book-grid">
          {sortedBooks.map(book => (
            <div key={book.id} className="book-card">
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
            {cart.map(item => (
              <li key={item.id}>
                {item.title} x {item.quantity} = ${item.price * item.quantity.toFixed(2)}
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
              </li>
            ))}
          </ul>
        ) : (
          <p>No items in cart.</p>
        )}
        <p>Total: ${total.toFixed(2)}</p>
      </aside>
    </div>
  );
};

export default App;
