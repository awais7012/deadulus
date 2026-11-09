import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Nike Air Max', brand: 'Nike', price: 120, sizes: ['9', '10', '11'], image: 'https://via.placeholder.com/150' },
  { id: 2, name: 'Adidas Ultra Boost', brand: 'Adidas', price: 150, sizes: ['7', '8', '9'], image: 'https://via.placeholder.com/150' },
  // Add more products here
];

const App = () => {
  const [cart, setCart] = useState([]);

  const addToCart = (product, size) => {
    const existingItem = cart.find(item => item.productId === product.id && item.size === size);
    if (existingItem) {
      setCart(cart.map(item => 
        item.productId === product.id && item.size === size ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else {
      setCart([...cart, { productId: product.id, size, quantity: 1 }]);
    }
  };

  const removeFromCart = (productId, size) => {
    setCart(cart.filter(item => item.productId !== productId || item.size !== size));
  };

  const increaseQuantity = (productId, size) => {
    setCart(cart.map(item => 
      item.productId === productId && item.size === size ? { ...item, quantity: item.quantity + 1 } : item
    ));
  };

  const decreaseQuantity = (productId, size) => {
    setCart(cart.map(item => 
      item.productId === productId && item.size === size ? { ...item, quantity: item.quantity - 1 } : item
    ));
  };

  const total = cart.reduce((acc, item) => acc + item.quantity * products.find(p => p.id === item.productId).price, 0);

  return (
    <div className="app">
      <h1>Sneaker Store</h1>
      <div className="product-grid">
        {products.map(product => (
          <div key={product.id} className="product">
            <img src={product.image} alt={product.name} />
            <h2>{product.name}</h2>
            <p>Brand: {product.brand}</p>
            <p>Price: ${product.price}</p>
            <select onChange={e => addToCart(product, e.target.value)}>
              <option value="">Select size</option>
              {product.sizes.map(size => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
            <button onClick={() => addToCart(product, product.sizes[0])}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart">
        <h2>Cart</h2>
        {cart.map(item => (
          <div key={item.productId}>
            <p>{products.find(p => p.id === item.productId).name} - Size {item.size}</p>
            <p>Quantity: {item.quantity}</p>
            <button onClick={() => increaseQuantity(item.productId, item.size)}>+</button>
            <button onClick={() => decreaseQuantity(item.productId, item.size)}>-</button>
            <button onClick={() => removeFromCart(item.productId, item.size)}>Remove</button>
          </div>
        ))}
        <p>Total: ${total}</p>
      </div>
    </div>
  );
};

export default App;
