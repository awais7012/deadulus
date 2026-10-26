import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, title: 'To Kill a Mockingbird', author: 'Harper Lee', genre: 'Fiction', rating: 4.5, price: 12.99 },
  { id: 2, title: '1984', author: 'George Orwell', genre: 'Dystopian', rating: 4.3, price: 9.99 },
  { id: 3, title: 'The Great Gatsby', author: 'F. Scott Fitzgerald', genre: 'Classic', rating: 4.2, price: 11.99 },
  { id: 4, title: 'Pride and Prejudice', author: 'Jane Austen', genre: 'Romance', rating: 4.4, price: 10.99 },
  { id: 5, title: 'The Catcher in the Rye', author: 'J.D. Salinger', genre: 'Classic', rating: 4.1, price: 8.99 },
  { id: 6, title: 'The Hobbit', author: 'J.R.R. Tolkien', genre: 'Fantasy', rating: 4.6, price: 15.99 },
  { id: 7, title: 'The Lord of the Rings', author: 'J.R.R. Tolkien', genre: 'Fantasy', rating: 4.7, price: 20.99 },
  { id: 8, title: 'The Shining', author: 'Stephen King', genre: 'Horror', rating: 4.0, price: 14.99 },
];

const App = () => {
  const [cart, setCart] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortByPrice, setSortByPrice] = useState(false);

  const addToCart = (product) => {
    const existingItem = cart.find(item => item.id === product.id);
    if (existingItem) {
      setCart(cart.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
  };

  const removeFromCart = (productId) => {
    setCart(cart.filter(item => item.id !== productId));
  };

  const updateQuantity = (productId, quantity) => {
    setCart(cart.map(item => item.id === productId ? { ...item, quantity } : item));
  };

  const filteredProducts = products.filter(product => 
    product.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    product.author.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sortedProducts = sortByPrice ? 
    filteredProducts.slice().sort((a, b) => a.price - b.price) : 
    filteredProducts;

  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0).toFixed(2);

  return (
    <div className="app">
      <header className="header">
        <div className="store-name">Bookstore</div>
        <div className="search">
          <input type="text" placeholder="Search by title or author" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        </div>
        <div className="cart" onClick={() => setShowCart(!showCart)}>
          Cart ({cart.length})
        </div>
      </header>
      <main className="main">
        <div className="hero">
          <h1>Welcome to Our Bookstore</h1>
          <p>Find your next great read</p>
        </div>
        <div className="product-grid">
          {sortedProducts.map(product => (
            <div key={product.id} className="product-card">
              <div className="image" style={{ backgroundImage: `linear-gradient(to bottom, #FAFAF9, #FFFFFF)` }}></div>
              <div className="details">
                <h2>{product.title}</h2>
                <p>{product.author}</p>
                <p>{product.genre}</p>
                <p>${product.price.toFixed(2)}</p>
                <button onClick={() => addToCart(product)}>Add to Cart</button>
              </div>
            </div>
          ))}
        </div>
      </main>
      <aside className="cart-drawer">
        {cart.length > 0 ? (
          <div className="cart-items">
            {cart.map(item => (
              <div key={item.id} className="cart-item">
                <div className="item-details">
                  <h3>{item.title}</h3>
                  <p>${item.price.toFixed(2)}</p>
                </div>
                <div className="item-controls">
                  <button onClick={() => updateQuantity(item.id, item.quantity - 1)}>-</button>
                  <span>{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.id, item.quantity + 1)}>+</button>
                  <button onClick={() => removeFromCart(item.id)}>Remove</button>
                </div>
              </div>
            ))}
            <div className="subtotal">
              Subtotal: ${subtotal}
            </div>
            <button>Checkout</button>
          </div>
        ) : (
          <div className="empty-state">
            Your cart is empty.
          </div>
        )}
      </aside>
      <footer className="footer">
        <a href="#">Privacy Policy</a>
        <a href="#">Terms of Service</a>
      </footer>
    </div>
  );
};

export default App;
