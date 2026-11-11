import React, { useState, useEffect } from 'react';
import './App.css';

const products = [
  { id: 1, title: 'Book 1', author: 'Author 1', genre: 'Genre 1', rating: 4.5, price: 19.99, image: 'https://via.placeholder.com/150' },
  { id: 2, title: 'Book 2', author: 'Author 2', genre: 'Genre 2', rating: 4.0, price: 29.99, image: 'https://via.placeholder.com/150' },
  // Add more products here
];

const App = () => {
  const [filteredProducts, setFilteredProducts] = useState(products);
  const [cart, setCart] = useState([]);
  const [sortByPrice, setSortByPrice] = useState(false);

  useEffect(() => {
    if (sortByPrice) {
      setFilteredProducts([...filteredProducts].sort((a, b) => a.price - b.price));
    } else {
      setFilteredProducts(products);
    }
  }, [sortByPrice]);

  const addToCart = (product) => {
    setCart([...cart, { ...product, quantity: 1 }]);
  };

  const removeFromCart = (productId) => {
    setCart(cart.filter(item => item.id !== productId));
  };

  const increaseQuantity = (productId) => {
    setCart(cart.map(item => item.id === productId ? { ...item, quantity: item.quantity + 1 } : item));
  };

  const decreaseQuantity = (productId) => {
    setCart(cart.map(item => item.id === productId ? { ...item, quantity: item.quantity - 1 } : item));
    if (cart.find(item => item.id === productId).quantity === 0) {
      removeFromCart(productId);
    }
  };

  const search = (event) => {
    const query = event.target.value.toLowerCase();
    setFilteredProducts(products.filter(product => product.title.toLowerCase().includes(query) || product.author.toLowerCase().includes(query)));
  };

  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="app">
      <div className="search">
        <input type="text" placeholder="Search by title or author" onChange={search} />
      </div>
      <div className="sort">
        <button onClick={() => setSortByPrice(!sortByPrice)}>
          {sortByPrice ? 'Sort by price (low to high)' : 'Sort by price (high to low)'}
        </button>
      </div>
      <div className="product-grid">
        {filteredProducts.map(product => (
          <div key={product.id} className="product">
            <img src={product.image} alt={product.title} />
            <h3>{product.title}</h3>
            <p>Author: {product.author}</p>
            <p>Genre: {product.genre}</p>
            <p>Rating: {product.rating}</p>
            <p>Price: ${product.price}</p>
            <button onClick={() => addToCart(product)}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart">
        <h2>Cart</h2>
        {cart.map(item => (
          <div key={item.id} className="cart-item">
            <img src={item.image} alt={item.title} />
            <h3>{item.title}</h3>
            <p>Price: ${item.price}</p>
            <p>Quantity: {item.quantity}</p>
            <button onClick={() => increaseQuantity(item.id)}>+</button>
            <button onClick={() => decreaseQuantity(item.id)}>-</button>
            <button onClick={() => removeFromCart(item.id)}>Remove</button>
          </div>
        ))}
        <p>Total: ${total}</p>
      </div>
    </div>
  );
};

export default App;
