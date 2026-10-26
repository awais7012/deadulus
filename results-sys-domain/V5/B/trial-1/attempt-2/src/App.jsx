import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Gadget A', specs: 'Specs A', price: 100, stock: 5, image: 'https://via.placeholder.com/150' },
  { id: 2, name: 'Gadget B', specs: 'Specs B', price: 200, stock: 3, image: 'https://via.placeholder.com/150' },
  { id: 3, name: 'Gadget C', specs: 'Specs C', price: 150, stock: 7, image: 'https://via.placeholder.com/150' },
  { id: 4, name: 'Gadget D', specs: 'Specs D', price: 250, stock: 2, image: 'https://via.placeholder.com/150' },
  { id: 5, name: 'Gadget E', specs: 'Specs E', price: 120, stock: 4, image: 'https://via.placeholder.com/150' },
  { id: 6, name: 'Gadget F', specs: 'Specs F', price: 180, stock: 6, image: 'https://via.placeholder.com/150' },
  { id: 7, name: 'Gadget G', specs: 'Specs G', price: 170, stock: 1, image: 'https://via.placeholder.com/150' },
  { id: 8, name: 'Gadget H', specs: 'Specs H', price: 220, stock: 0, image: 'https://via.placeholder.com/150' },
];

function App() {
  const [cart, setCart] = useState({});

  const addToCart = (productId) => {
    if (cart[productId] && cart[productId] + 1 > products.find(p => p.id === productId).stock) return;
    setCart(prevCart => ({
      ...prevCart,
      [productId]: (prevCart[productId] || 0) + 1
    }));
  };

  const removeFromCart = (productId) => {
    setCart(prevCart => {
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
    if (cart[productId] + 1 > products.find(p => p.id === productId).stock) return;
    setCart(prevCart => ({
      ...prevCart,
      [productId]: (prevCart[productId] || 0) + 1
    }));
  };

  const decreaseQuantity = (productId) => {
    setCart(prevCart => {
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
    const product = products.find(p => p.id === parseInt(productId));
    return acc + product.price * cart[productId];
  }, 0);

  return (
    <div className="App">
      <h1>Gadget Store</h1>
      <div className="product-grid">
        {products.map(product => (
          <div key={product.id} className="product">
            <img src={product.image} alt={product.name} />
            <h2>{product.name}</h2>
            <p>{product.specs}</p>
            <p>${product.price}</p>
            <p>{product.stock > 0 ? `In stock: ${product.stock}` : 'Sold out'}</p>
            <button onClick={() => addToCart(product.id)} disabled={product.stock === 0}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart">
        <h2>Cart</h2>
        {Object.keys(cart).map(productId => (
          <div key={productId} className="cart-item">
            <img src={products.find(p => p.id === parseInt(productId)).image} alt={products.find(p => p.id === parseInt(productId)).name} />
            <h3>{products.find(p => p.id === parseInt(productId)).name}</h3>
            <p>Price: ${products.find(p => p.id === parseInt(productId)).price}</p>
            <p>Quantity: {cart[productId]}</p>
            <button onClick={() => increaseQuantity(productId)}>+</button>
            <button onClick={() => decreaseQuantity(productId)}>-</button>
            <button onClick={() => removeFromCart(productId)}>Remove</button>
          </div>
        ))}
        <p>Total: ${total}</p>
      </div>
    </div>
  );
}

export default App;
