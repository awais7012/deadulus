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
        <button onClick={() => setSort(prevSort => prevSort === 'asc' ? 'desc' : 'asc')}>
          {sort === 'asc' ? 'Sort by Price (Low to High)' : 'Sort by Price (High to Low)'}
        </button>
      </header>
      <main className="main">
        <div className="product-grid">
          {sortedBooks.map(book => (
            <div key={book.id} className="product-card">
              <div className="product-image">{book.title[0]}</div>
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
      <aside className="cart">
        <h2>Cart</h2>
        {cart.length > 0 ? (
          <ul>
            {cart.map(item => (
              <li key={item.id}>
                {item.title} x {item.qty} 
                <button onClick={() => updateCartItemQty(item.id, item.qty - 1)}>-</button>
                <button onClick={() => updateCartItemQty(item.id, item.qty + 1)}>+</button>
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
                <p>${(item.price * item.qty).toFixed(2)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p>Nothing here yet.</p>
        )}
        <p>Total: ${total.toFixed(2)}</p>
      </aside>
    </div>
  );
};

export default App;
