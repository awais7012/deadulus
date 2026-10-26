import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Gadget A', specs: 'Specs A', price: 100, stock: 5, image: '/placeholder.jpg' },
  { id: 2, name: 'Gadget B', specs: 'Specs B', price: 200, stock: 3, image: '/placeholder.jpg' },
  // Add more products as needed
  { id: 8, name: 'Gadget H', specs: 'Specs H', price: 800, stock: 1, image: '/placeholder.jpg' },
];

const App = () => {
  const [cart, setCart] = useState({});
  const [total, setTotal] = useState(0);

  const addToCart = (productId, quantity) => {
    if (quantity > 0 && quantity <= products[productId - 1].stock) {
      setCart((prevCart) => {
        const newCart = { ...prevCart };
        if (newCart[productId]) {
          newCart[productId] += quantity;
        } else {
          newCart[productId] = quantity;
        }
        return newCart;
      });
      updateTotal();
    }
  };

  const updateTotal = () => {
    const newTotal = Object.keys(cart).reduce((acc, productId) => {
      return acc + cart[productId] * products[productId - 1].price;
    }, 0);
    setTotal(newTotal);
  };

  const removeFromCart = (productId) => {
    setCart((prevCart) => {
      const newCart = { ...prevCart };
      delete newCart[productId];
      return newCart;
    });
    updateTotal();
  };

  const increaseQuantity = (productId) => {
    addToCart(productId, 1);
  };

  const decreaseQuantity = (productId) => {
    addToCart(productId, -1);
  };

  return (
    <div className="app">
      <h1>Gadget Store</h1>
      <div className="product-grid">
        {products.map((product) => (
          <div key={product.id} className="product">
            <img src={product.image} alt={product.name} />
            <h2>{product.name}</h2>
            <p>{product.specs}</p>
            <p>${product.price}</p>
            <p>{product.stock > 0 ? `Stock: ${product.stock}` : 'Sold out'}</p>
            {product.stock > 0 && (
              <button onClick={() => addToCart(product.id, 1)}>Add to Cart</button>
            )}
          </div>
        ))}
      </div>
      <div className="cart">
        <h2>Cart</h2>
        {Object.keys(cart).map((productId) => (
          <div key={productId} className="cart-item">
            <img src={products[productId - 1].image} alt={products[productId - 1].name} />
            <h3>{products[productId - 1].name}</h3>
            <p>Price: ${products[productId - 1].price}</p>
            <p>Quantity: {cart[productId]}</p>
            <button onClick={() => decreaseQuantity(productId)}>-</button>
            <button onClick={() => increaseQuantity(productId)}>+</button>
            <button onClick={() => removeFromCart(productId)}>Remove</button>
          </div>
        ))}
        <p>Total: ${total}</p>
      </div>
    </div>
  );
};

export default App;
