import React, { useState, useEffect } from 'react';
import './App.css';

const products = [
  { id: 1, title: 'Book 1', author: 'Author 1', genre: 'Genre 1', rating: 4.5, price: 19.99, image: 'https://via.placeholder.com/150' },
  { id: 2, title: 'Book 2', author: 'Author 2', genre: 'Genre 2', rating: 4.2, price: 29.99, image: 'https://via.placeholder.com/150' },
  // Add more products here...
];

const App = () => {
  const [filteredProducts, setFilteredProducts] = useState(products);
  const [cart, setCart] = useState([]);
  const [sortAscending, setSortAscending] = useState(true);

  useEffect(() => {
    setFilteredProducts(products);
  }, []);

  const handleSearch = (event) => {
    const query = event.target.value.toLowerCase();
    const filtered = products.filter(product => 
      product.title.toLowerCase().includes(query) || 
      product.author.toLowerCase().includes(query)
    );
    setFilteredProducts(filtered);
  };

  const handleSort = () => {
    const sorted = [...filteredProducts].sort((a, b) => 
      sortAscending ? a.price - b.price : b.price - a.price
    );
    setFilteredProducts(sorted);
    setSortAscending(!sortAscending);
  };

  const handleAddToCart = (product) => {
    const existingItem = cart.find(item => item.id === product.id);
    if (existingItem) {
      setCart(cart.map(item => 
        item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
  };

  const handleRemoveFromCart = (productId) => {
    setCart(cart.filter(item => item.id !== productId));
  };

  const handleIncreaseQuantity = (productId) => {
    setCart(cart.map(item => 
      item.id === productId ? { ...item, quantity: item.quantity + 1 } : item
    ));
  };

  const handleDecreaseQuantity = (productId) => {
    setCart(cart.map(item => 
      item.id === productId ? { ...item, quantity: item.quantity - 1 } : item
    ));
  };

  const getTotal = () => {
    return cart.reduce((total, item) => total + item.price * item.quantity, 0);
  };

  return (
    <div className="App">
      <header>
        <h1>Bookstore</h1>
        <input type="text" placeholder="Search by title or author" onChange={handleSearch} />
        <button onClick={handleSort}>
          Sort by price {sortAscending ? '↑' : '↓'}
        </button>
      </header>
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
      <div className="cart-panel">
        <h2>Cart</h2>
        {cart.map(item => (
          <div key={item.id} className="cart-item">
            <img src={item.image} alt={item.title} />
            <h3>{item.title}</h3>
            <p>Price: ${item.price}</p>
            <p>Quantity: {item.quantity}</p>
            <button onClick={() => handleDecreaseQuantity(item.id)}>-</button>
            <button onClick={() => handleIncreaseQuantity(item.id)}>+</button>
            <button onClick={() => handleRemoveFromCart(item.id)}>Remove</button>
          </div>
        ))}
        <p>Total: ${getTotal()}</p>
      </div>
    </div>
  );
};

export default App;
