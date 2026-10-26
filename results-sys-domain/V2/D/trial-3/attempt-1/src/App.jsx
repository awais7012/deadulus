import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Air Max 97', brand: 'Nike', price: 199.99, sizes: ['40', '41', '42'] },
  { id: 2, name: 'Yeezy 350', brand: 'Adidas', price: 249.99, sizes: ['40', '41', '42'] },
  // Add more products here
];

const App = () => {
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);

  const addToCart = (product, size) => {
    const existingItem = cart.find(item => item.id === product.id && item.size === size);
    if (existingItem) {
      setCart(cart.map(item => 
        item.id === product.id && item.size === size ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else {
      setCart([...cart, { ...product, size, quantity: 1 }]);
    }
  };

  const removeFromCart = (id, size) => {
    setCart(cart.filter(item => item.id !== id || item.size !== size));
  };

  const increaseQuantity = (id, size) => {
    setCart(cart.map(item => 
      item.id === id && item.size === size ? { ...item, quantity: item.quantity + 1 } : item
    ));
  };

  const decreaseQuantity = (id, size) => {
    setCart(cart.map(item => 
      item.id === id && item.size === size ? { ...item, quantity: item.quantity - 1 } : item
    ));
  };

  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0).toFixed(2);

  return (
    <div className="App">
      <header className="header">
        <div className="store-name">Sneaker Store</div>
        <div className="search-filter">Search/Filter</div>
        <button className="cart-button" onClick={() => setCartOpen(!cartOpen)}>
          Cart ({cart.length})
        </button>
      </header>
      <div className="hero-band">
        <h1>Welcome to Sneaker Store</h1>
        <p>Shop the latest sneakers</p>
      </div>
      <div className="product-grid">
        {products.map(product => (
          <div key={product.id} className="product-card">
            <div className="image">👟</div>
            <div className="details">
              <div className="name">{product.name}</div>
              <div className="brand">{product.brand}</div>
              <div className="price">${product.price.toFixed(2)}</div>
              <select onChange={e => addToCart(product, e.target.value)}>
                {product.sizes.map(size => (
                  <option key={size} value={size}>
                    Size {size}
                  </option>
                ))}
              </select>
              <button onClick={() => addToCart(product, product.sizes[0])}>Add to Cart</button>
            </div>
          </div>
        ))}
      </div>
      {cartOpen && (
        <div className="cart-drawer">
          <div className="cart-items">
            {cart.length === 0 ? (
              <div className="empty-state">Your cart is empty</div>
            ) : (
              cart.map(item => (
                <div key={`${item.id}-${item.size}`} className="cart-item">
                  <div className="item-details">
                    <div className="name">{item.name}</div>
                    <div className="size">Size {item.size}</div>
                    <div className="price">${item.price.toFixed(2)}</div>
                  </div>
                  <div className="quantity-controls">
                    <button onClick={() => decreaseQuantity(item.id, item.size)}>-</button>
                    <div className="quantity">{item.quantity}</div>
                    <button onClick={() => increaseQuantity(item.id, item.size)}>+</button>
                  </div>
                  <button onClick={() => removeFromCart(item.id, item.size)}>Remove</button>
                </div>
              ))
            )}
          </div>
          <div className="subtotal">Subtotal: ${total}</div>
          <button className="checkout-button">Checkout</button>
        </div>
      )}
      <footer className="footer">
        <a href="#">Privacy Policy</a>
        <a href="#">Terms of Service</a>
      </footer>
    </div>
  );
};

export default App;
