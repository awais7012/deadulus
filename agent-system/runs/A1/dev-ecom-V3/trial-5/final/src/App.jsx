import React, { useState } from 'react';
import products from './data';

const App = () => {
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [sortByPrice, setSortByPrice] = useState(false);

  const filteredProducts = products.filter(product =>
    product.title.toLowerCase().includes(search.toLowerCase()) ||
    product.author.toLowerCase().includes(search.toLowerCase())
  );

  const sortedProducts = sortByPrice
    ? [...filteredProducts].sort((a, b) => a.price - b.price)
    : filteredProducts;

  const addToCart = (id) => {
    setCart(prevCart =>
      prevCart.some(item => item.id === id)
        ? prevCart.map(item => (item.id === id ? { ...item, qty: item.qty + 1 } : item))
        : [...prevCart, { id, qty: 1 }]
    );
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const increaseQuantity = (id) => {
    setCart(prevCart =>
      prevCart.map(item => (item.id === id ? { ...item, qty: item.qty + 1 } : item))
    );
  };

  const decreaseQuantity = (id) => {
    setCart(prevCart =>
      prevCart.map(item => (item.id === id ? { ...item, qty: item.qty > 1 ? item.qty - 1 : 1 } : item))
    );
  };

  const total = cart.reduce((acc, item) => acc + item.qty * item.price, 0);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
  };

  const handleSortByPriceChange = () => {
    setSortByPrice(prevState => !prevState);
  };

  const handleCheckout = () => {
    alert('Thank you for your order!');
    setCart([]);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Bookstore</h1>
        <input type="text" placeholder="Search by title or author" value={search} onChange={handleSearchChange} />
        <button onClick={handleSortByPriceChange}>
          {sortByPrice ? 'Sort by price (low to high)' : 'Sort by price (high to low)'}
        </button>
        <button onClick={() => setCart([])}>Clear Cart</button>
      </header>
      <main className="main">
        <div className="product-grid">
          {sortedProducts.map(product => (
            <div key={product.id} className="product-card">
              <div className="product-image">{product.image}</div>
              <h2>{product.title}</h2>
              <p>{product.author}</p>
              <p>{product.genre}</p>
              <p>{product.rating} stars</p>
              <p>${product.price.toFixed(2)}</p>
              <button onClick={() => addToCart(product.id)}>Add to Cart</button>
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
                {item.qty} x {item.price.toFixed(2)} = ${item.qty * item.price.toFixed(2)}
                <button onClick={() => increaseQuantity(item.id)}>+</button>
                <button onClick={() => decreaseQuantity(item.id)}>-</button>
                <button onClick={() => removeFromCart(item.id)}>Remove</button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Your cart is empty.</p>
        )}
        <p>Total: ${total.toFixed(2)}</p>
        <button onClick={handleCheckout}>Checkout</button>
      </aside>
    </div>
  );
};

export default App;
