import React, { useState, useEffect } from 'react';
import './App.css';

const products = [
  { id: 1, title: 'Book 1', author: 'Author 1', genre: 'Genre 1', rating: 4.5, price: 19.99, image: 'https://via.placeholder.com/150' },
  { id: 2, title: 'Book 2', author: 'Author 2', genre: 'Genre 2', rating: 4.2, price: 29.99, image: 'https://via.placeholder.com/150' },
  // Add more products here
];

const App = () => {
  const [filteredProducts, setFilteredProducts] = useState(products);
  const [cart, setCart] = useState([]);
  const [sortAscending, setSortAscending] = useState(true);

  useEffect(() => {
    const sortedProducts = [...filteredProducts].sort((a, b) => {
      if (sortAscending) {
        return a.price - b.price;
      } else {
        return b.price - a.price;
      }
    });
    setFilteredProducts(sortedProducts);
  }, [sortAscending, filteredProducts]);

  const handleSearch = (event) => {
    const query = event.target.value.toLowerCase();
    const filtered = products.filter(product => 
      product.title.toLowerCase().includes(query) || 
      product.author.toLowerCase().includes(query)
    );
    setFilteredProducts(filtered);
  };

  const handleAddToCart = (product) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.id === product.id);
      if (existingItem) {
        return prevCart.map(item => 
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      } else {
        return [...prevCart, { ...product, quantity: 1 }];
      }
    });
  };

  const handleRemoveFromCart = (productId) => {
    setCart(prevCart => prevCart.filter(item => item.id !== productId));
  };

  const handleQuantityChange = (productId, newQuantity) => {
    setCart(prevCart => prevCart.map(item => 
      item.id === productId ? { ...item, quantity: newQuantity } : item
    ));
  };

  const calculateTotal = () => {
    return cart.reduce((total, item) => total + item.price * item.quantity, 0);
  };

  return (
    <div className="app">
      <header>
        <h1>Bookstore</h1>
        <input type="text" placeholder="Search by title or author" onChange={handleSearch} />
      </header>
      <main>
        <button onClick={() => setSortAscending(prev => !prev)}>
          {sortAscending ? 'Sort by Price (Low to High)' : 'Sort by Price (High to Low)'}
        </button>
        <div className="product-grid">
          {filteredProducts.map(product => (
            <div key={product.id} className="product-card">
              <img src={product.image} alt={product.title} />
              <h3>{product.title}</h3>
              <p>Author: {product.author}</p>
              <p>Genre: {product.genre}</p>
              <p>Rating: {product.rating}</p>
              <p>Price: ${product.price}</p>
              <button onClick={() => handleAddToCart(product)}>Add to Cart</button>
            </div>
          ))}
        </div>
      </main>
      <aside>
        <h2>Cart</h2>
        <ul>
          {cart.map(item => (
            <li key={item.id}>
              {item.title} x {item.quantity} - ${item.price * item.quantity}
              <button onClick={() => handleQuantityChange(item.id, item.quantity - 1)}>-</button>
              <button onClick={() => handleQuantityChange(item.id, item.quantity + 1)}>+</button>
              <button onClick={() => handleRemoveFromCart(item.id)}>Remove</button>
            </li>
          ))}
        </ul>
        <p>Total: ${calculateTotal()}</p>
      </aside>
    </div>
  );
};

export default App;
