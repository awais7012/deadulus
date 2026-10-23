import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Product 1', price: 10, image: 'https://via.placeholder.com/150' },
  { id: 2, name: 'Product 2', price: 20, image: 'https://via.placeholder.com/150' },
  { id: 3, name: 'Product 3', price: 30, image: 'https://via.placeholder.com/150' },
  { id: 4, name: 'Product 4', price: 40, image: 'https://via.placeholder.com/150' },
  { id: 5, name: 'Product 5', price: 50, image: 'https://via.placeholder.com/150' },
  { id: 6, name: 'Product 6', price: 60, image: 'https://via.placeholder.com/150' },
  { id: 7, name: 'Product 7', price: 70, image: 'https://via.placeholder.com/150' },
  { id: 8, name: 'Product 8', price: 80, image: 'https://via.placeholder.com/150' },
];

const App = () => {
  const [cart, setCart] = useState({});

  const addToCart = (product) => {
    if (cart[product.id]) {
      setCart({
        ...cart,
        [product.id]: cart[product.id] + 1,
      });
    } else {
      setCart({
        ...cart,
        [product.id]: 1,
      });
    }
  };

  const removeFromCart = (productId) => {
    setCart((prevCart) => {
      const updatedCart = { ...prevCart };
      if (updatedCart[productId] > 1) {
        updatedCart[productId] -= 1;
      } else {
        delete updatedCart[productId];
      }
      return updatedCart;
    });
  };

  const getTotal = () => {
    return Object.values(cart).reduce((acc, quantity) => acc + quantity, 0);
  };

  return (
    <div className="app">
      <div className="product-grid">
        {products.map((product) => (
          <div key={product.id} className="product">
            <img src={product.image} alt={product.name} />
            <h3>{product.name}</h3>
            <p>${product.price}</p>
            <button onClick={() => addToCart(product)}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart">
        <h2>Cart</h2>
        <ul>
          {Object.entries(cart).map(([productId, quantity]) => (
            <li key={productId}>
              {products.find((product) => product.id === parseInt(productId)).name} x {quantity}
              <button onClick={() => removeFromCart(productId)}>Remove</button>
            </li>
          ))}
        </ul>
        <p>Total: ${getTotal()}</p>
      </div>
    </div>
  );
};

export default App;
