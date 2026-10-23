import React, { useState } from 'react';

const App = () => {
  const [products] = useState([
    { id: 1, name: 'Product 1', price: 19.99, image: 'https://picsum.photos/seed/1/300/200' },
    { id: 2, name: 'Product 2', price: 29.99, image: 'https://picsum.photos/seed/2/300/200' },
    { id: 3, name: 'Product 3', price: 39.99, image: 'https://picsum.photos/seed/3/300/200' },
    { id: 4, name: 'Product 4', price: 49.99, image: 'https://picsum.photos/seed/4/300/200' },
    { id: 5, name: 'Product 5', price: 59.99, image: 'https://picsum.photos/seed/5/300/200' },
    { id: 6, name: 'Product 6', price: 69.99, image: 'https://picsum.photos/seed/6/300/200' },
    { id: 7, name: 'Product 7', price: 79.99, image: 'https://picsum.photos/seed/7/300/200' },
    { id: 8, name: 'Product 8', price: 89.99, image: 'https://picsum.photos/seed/8/300/200' },
  ]);

  const [cart, setCart] = useState([]);

  const handleAddToCart = (product) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.id === product.id);
      if (existingItem) {
        return prevCart.map(item =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      } else {
        return [...prevCart, { ...product, quantity: 1 }];
      }
    });
  };

  const handleUpdateQuantity = (id, newQuantity) => {
    setCart(prevCart =>
      prevCart.map(item =>
        item.id === id
          ? { ...item, quantity: newQuantity }
          : item
      )
    );
  };

  const handleRemoveItem = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
  };

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2);

  return (
    <div className="app">
      <div className="product-grid">
        {products.map(product => (
          <div key={product.id} className="product-card">
            <img src={product.image} alt={product.name} />
            <h3>{product.name}</h3>
            <p>${product.price.toFixed(2)}</p>
            <button onClick={() => handleAddToCart(product)}>Add to Cart</button>
          </div>
        ))}
      </div>
      <div className="cart-panel">
        <h2>Shopping Cart</h2>
        {cart.length === 0 ? (
          <p>Your cart is empty.</p>
        ) : (
          <>
            {cart.map(item => (
              <div key={item.id} className="cart-item">
                <div>
                  <h4>{item.name}</h4>
                  <p>${item.price.toFixed(2)} x {item.quantity}</p>
                </div>
                <div className="quantity-controls">
                  <button 
                    onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)} 
                    disabled={item.quantity <= 1}
                  >
                    -
                  </button>
                  <span>{item.quantity}</span>
                  <button 
                    onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                  >
                    +
                  </button>
                  <button onClick={() => handleRemoveItem(item.id)}>Remove</button>
                </div>
              </div>
            ))}
            <div className="cart-total">
              <h3>Total: ${total}</h3>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default App;
