import React from 'react';
import './App.css';

function App() {
  const products = [
    { id: 1, name: 'Product 1', price: 19.99, image: 'https://via.placeholder.com/100x100' },
    { id: 2, name: 'Product 2', price: 9.99, image: 'https://via.placeholder.com/100x100' },
    { id: 3, name: 'Product 3', price: 29.99, image: 'https://via.placeholder.com/100x100' },
    { id: 4, name: 'Product 4', price: 14.99, image: 'https://via.placeholder.com/100x100' },
    { id: 5, name: 'Product 5', price: 24.99, image: 'https://via.placeholder.com/100x100' },
    { id: 6, name: 'Product 6', price: 19.99, image: 'https://via.placeholder.com/100x100' },
    { id: 7, name: 'Product 7', price: 9.99, image: 'https://via.placeholder.com/100x100' },
    { id: 8, name: 'Product 8', price: 29.99, image: 'https://via.placeholder.com/100x100' },
  ];

  const [cart, setCart] = React.useState([]);
  const [total, setTotal] = React.useState(0);

  const handleAddToCart = (product) => {
    setCart((prevCart) => [...prevCart, product]);
    setTotal((prevTotal) => prevTotal + product.price);
  };

  const handleRemoveFromCart = (product) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== product.id));
    setTotal((prevTotal) => prevTotal - product.price);
  };

  const handleQuantityChange = (product, quantity) => {
    setCart((prevCart) =>
      prevCart.map((item) => (item.id === product.id ? { ...item, quantity } : item))
    );
    setTotal((prevTotal) => prevTotal + (quantity - product.quantity) * product.price);
  };

  return (
    <div className="app">
      <h1>Shop</h1>
      <div className="products">
        {products.map((product) => (
          <div key={product.id} className="product">
            <h2>{product.name}</h2>
            <p>${product.price}</p>
            <img src={product.image} alt={product.name} />
            <button onClick={() => handleAddToCart(product)}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart-panel">
        <h2>Cart</h2>
        <ul>
          {cart.map((product) => (
            <li key={product.id}>
              <h3>{product.name}</h3>
              <p>Quantity: {product.quantity}</p>
              <button onClick={() => handleRemoveFromCart(product)}>Remove</button>
              <button onClick={() => handleQuantityChange(product, product.quantity + 1)}>+</button>
              <button onClick={() => handleQuantityChange(product, product.quantity - 1)}>-</button>
            </li>
          ))}
        </ul>
        <p>Total: ${total}</p>
      </div>
    </div>
  );
}

export default App;
