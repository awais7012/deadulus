import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Air Max 97', brand: 'Nike', price: 120, sizes: ['US 7', 'US 8', 'US 9'] },
  { id: 2, name: 'Yeezy Boost 350', brand: 'Adidas', price: 250, sizes: ['US 7', 'US 8', 'US 9'] },
  // Add more products here
];

const App = () => {
  const [cart, setCart] = useState([]);

  const addToCart = (productId, size) => {
    const product = products.find(p => p.id === productId);
    const existingItem = cart.find(item => item.productId === productId && item.size === size);

    if (existingItem) {
      setCart(prevCart =>
        prevCart.map(item =>
          item.productId === productId && item.size === size
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      );
    } else {
      setCart(prevCart => [...prevCart, { productId, size, quantity: 1 }]);
    }
  };

  const removeFromCart = (productId, size) => {
    setCart(prevCart =>
      prevCart.filter(item => !(item.productId === productId && item.size === size))
    );
  };

  const increaseQuantity = (productId, size) => {
    setCart(prevCart =>
      prevCart.map(item =>
        item.productId === productId && item.size === size
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    );
  };

  const decreaseQuantity = (productId, size) => {
    setCart(prevCart =>
      prevCart.map(item =>
        item.productId === productId && item.size === size
          ? { ...item, quantity: item.quantity > 1 ? item.quantity - 1 : 1 }
          : item
      )
    );
  };

  const getTotal = () => {
    return cart.reduce((total, item) => {
      const product = products.find(p => p.id === item.productId);
      return total + product.price * item.quantity;
    }, 0);
  };

  return (
    <div className="app">
      <h1>Sneaker Store</h1>
      <div className="product-grid">
        {products.map(product => (
          <div key={product.id} className="product">
            <img src="https://via.placeholder.com/150" alt={product.name} />
            <h2>{product.name}</h2>
            <p>{product.brand}</p>
            <p>${product.price}</p>
            <select onChange={e => addToCart(product.id, e.target.value)}>
              <option value="">Select size</option>
              {product.sizes.map(size => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
            <button onClick={() => addToCart(product.id, product.sizes[0])}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart">
        <h2>Cart</h2>
        <ul>
          {cart.map(item => (
            <li key={item.productId}>
              {products.find(p => p.id === item.productId).name} - {item.size} - ${products.find(p => p.id === item.productId).price} x {item.quantity}
              <button onClick={() => decreaseQuantity(item.productId, item.size)}>-</button>
              <button onClick={() => increaseQuantity(item.productId, item.size)}>+</button>
              <button onClick={() => removeFromCart(item.productId, item.size)}>Remove</button>
            </li>
          ))}
        </ul>
        <p>Total: ${getTotal()}</p>
      </div>
    </div>
  );
};

export default App;
