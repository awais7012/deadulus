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
    a[sort].localeCompare(b[sort])
  );

  const addToCart = (book) => {
    setCart(prevCart => 
      prevCart.some(item => item.id === book.id) 
        ? prevCart.map(item => 
            item.id === book.id ? { ...item, quantity: item.quantity + 1 } : item
          ) 
        : [...prevCart, { ...book, quantity: 1 }]
    );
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
          onChange={(e) => setSearch(e.target.value)} 
        />
        <button onClick={() => setSort(prevSort => prevSort === 'title' ? 'price' : 'title')}>
          Sort by {sort === 'title' ? 'Price' : 'Title'}
        </button>
      </header>
      <main className="main">
        <div className="book-grid">
          {sortedBooks.map(book => (
            <div key={book.id} className="book-card">
              <h2>{book.title}</h2>
              <p>{book.author}</p>
              <p>{book.genre}</p>
              <p>{book.rating}</p>
              <p>${book.price}</p>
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
                {item.title} x {item.quantity} = ${item.price * item.quantity}
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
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
