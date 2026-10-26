import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Air Max 97', brand: 'Nike', price: 120, sizes: ['36', '37', '38', '39'] },
  { id: 2, name: 'Yeezy Boost 350', brand: 'Adidas', price: 200, sizes: ['40', '41', '42', '43'] },
  { id: 3, name: 'Ultra Boost', brand: 'Adidas', price: 180, sizes: ['37', '38', '39', '40'] },
  { id: 4, name: 'Puma RS-X', brand: 'Puma', price: 150, sizes: ['36', '37', '38', '39'] },
  { id: 5, name: 'Jordan 1', brand: 'Nike', price: 250, sizes: ['38', '39', '40', '41'] },
  { id: 6, name: 'Vans Old Skool', brand: 'Vans', price: 100, sizes: ['36', '37', '38', '39'] },
  { id: 7, name: 'Converse Chuck Taylor', brand: 'Converse', price: 80, sizes: ['36', '37', '38', '39'] },
  { id: 8, name: 'New Balance 990', brand: 'New Balance', price: 130, sizes: ['36', '37', '38', '39'] },
];

const App = () => {
  const [cart, setCart] = useState([]);

  const addToCart = (product, size) => {
    const existingItem = cart.find(item => item.id === product.id && item.size === size);
    if (existingItem) {
      setCart(prevCart => prevCart.map(item => 
        item.id === product.id && item.size === size ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else {
      setCart(prevCart => [...prevCart, { ...product, size, quantity: 1 }]);
    }
  };

  const removeFromCart = (id, size) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id || item.size !== size));
  };

  const increaseQuantity = (id, size) => {
    setCart(prevCart => prevCart.map(item => 
      item.id === id && item.size === size ? { ...item, quantity: item.quantity + 1 } : item
    ));
  };

  const decreaseQuantity = (id, size) => {
    setCart(prevCart => prevCart.map(item => 
      item.id === id && item.size === size ? { ...item, quantity: item.quantity - 1 } : item
    )).filter(item => item.quantity > 0);
  };

  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="app">
      <h1>Sneaker Store</h1>
      <div className="product-grid">
        {products.map(product => (
          <div key={product.id} className="product-card">
            <img src="/src/assets/placeholder.jpg" alt={product.name} />
            <h2>{product.name}</h2>
            <p>{product.brand}</p>
            <p>${product.price}</p>
            <select onChange={e => addToCart(product, e.target.value)}>
              <option value="">Select Size</option>
              {product.sizes.map(size => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
            <button onClick={() => addToCart(product, product.sizes[0])}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart-panel">
        <h2>Cart</h2>
        <ul>
          {cart.map(item => (
            <li key={item.id}>
              {item.name} - {item.size} - ${item.price} x {item.quantity}
              <button onClick={() => increaseQuantity(item.id, item.size)}>+</button>
              <button onClick={() => decreaseQuantity(item.id, item.size)}>-</button>
              <button onClick={() => removeFromCart(item.id, item.size)}>Remove</button>
            </li>
          ))}
        </ul>
        <p>Total: ${total}</p>
      </div>
    </div>
  );
};

export default App;
