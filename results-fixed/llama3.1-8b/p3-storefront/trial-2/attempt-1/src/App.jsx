import React from 'react';
import './App.css';

function App() {
  const products = [
    { id: 1, name: 'Product 1', price: 19.99, image: 'https://via.placeholder.com/100x100' },
    { id: 2, name: 'Product 2', price: 9.99, image: 'https://via.placeholder.com/100x100' },
    { id: 3, name: 'Product 3', price: 29.99, image: 'https://via.placeholder.com/100x100' },
    { id: 4, name: 'Product 4', price: 14.99, image: 'https://via.placeholder.com/100x100' },
    { id: 5, name: 'Product 5', price: 24.99, image: 'https://via.placeholder.com/100x100' },
    { id: 6, name: 'Product 6', price: 34.99, image: 'https://via.placeholder.com/100x100' },
    { id: 7, name: 'Product 7', price: 39.99, image: 'https://via.placeholder.com/100x100' },
    { id: 8, name: 'Product 8', price: 49.99, image: 'https://via.placeholder.com/100x100' },
  ];

  const [cart, setCart] = React.useState([]);
  const [total, setTotal] = React.useState(0);

  const handleAddToCart = (product) => {
    setCart([...cart, product]);
    setTotal(total + product.price);
  };

  const handleRemoveFromCart = (product) => {
    setCart(cart.filter((item) => item.id !== product.id));
    setTotal(total - product.price);
  };

  const handleQuantityChange = (product, quantity) => {
    setCart(cart.map((item) => (item.id === product.id ? { ...item, quantity } : item)));
    setTotal(total + (quantity - product.quantity) * product.price);
  };

  return (
    <div className="app">
      <h1>Shopping Cart</h1>
      <div className="products-grid">
        {products.map((product) => (
          <div key={product.id} className="product">
            <img src={product.image} alt={product.name} />
            <h2>{product.name}</h2>
            <p>${product.price}</p>
            <button onClick={() => handleAddToCart(product)}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart-panel">
        <h2>Cart</h2>
        <ul>
          {cart.map((product) => (
            <li key={product.id}>
              <img src={product.image} alt={product.name} />
              <h2>{product.name}</h2>
              <p>${product.price}</p>
              <input
                type="number"
                value={product.quantity}
                onChange={(e) => handleQuantityChange(product, parseInt(e.target.value))}
              />
              <button onClick={() => handleRemoveFromCart(product)}>Remove</button>
            </li>
          ))}
        </ul>
        <p>Total: ${total}</p>
      </div>
    </div>
  );
}

export default App;
