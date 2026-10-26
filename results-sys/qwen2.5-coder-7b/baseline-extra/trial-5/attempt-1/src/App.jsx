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
      const newCart = { ...prevCart };
      if (newCart[productId] > 1) {
        newCart[productId]--;
      } else {
        delete newCart[productId];
      }
      return newCart;
    });
  };

  const increaseQuantity = (productId) => {
    setCart((prevCart) => ({
      ...prevCart,
      [productId]: (prevCart[productId] || 0) + 1,
    }));
  };

  const decreaseQuantity = (productId) => {
    setCart((prevCart) => {
      const newCart = { ...prevCart };
      if (newCart[productId] > 1) {
        newCart[productId]--;
      } else {
        delete newCart[productId];
      }
      return newCart;
    });
  };

  const total = Object.keys(cart).reduce((acc, productId) => {
    const product = products.find((p) => p.id === parseInt(productId));
    return acc + product.price * cart[productId];
  }, 0);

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
        {Object.keys(cart).map((productId) => {
          const product = products.find((p) => p.id === parseInt(productId));
          return (
            <div key={productId} className="cart-item">
              <img src={product.image} alt={product.name} />
              <h3>{product.name}</h3>
              <p>${product.price}</p>
              <div className="quantity">
                <button onClick={() => decreaseQuantity(productId)}>-</button>
                <span>{cart[productId]}</span>
                <button onClick={() => increaseQuantity(productId)}>+</button>
              </div>
              <button onClick={() => removeFromCart(productId)}>Remove</button>
            </div>
          );
        })}
        <p>Total: ${total}</p>
      </div>
    </div>
  );
};

export default App;
