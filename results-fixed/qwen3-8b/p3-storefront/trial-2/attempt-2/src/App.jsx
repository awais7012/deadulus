import React, { useState } from 'react';
import ProductGrid from './ProductGrid';
import CartPanel from './CartPanel';
import './styles.css';

const App = () => {
  const [cart, setCart] = useState([]);

  const products = [
    { id: 1, name: 'Product 1', price: 19.99, image: 'https://picsum.photos/seed/1/300/200' },
    { id: 2, name: 'Product 2', price: 29.99, image: 'https://picsum.photos/seed/2/300/200' },
    { id: 3, name: 'Product 3', price: 39.99, image: 'https://picsum.photos/seed/3/300/200' },
    { id: 4, name: 'Product 4', price: 49.99, image: 'https://picsum.photos/seed/4/300/200' },
    { id: 5, name: 'Product 5', price: 59.99, image: 'https://picsum.photos/seed/5/300/200' },
    { id: 6, name: 'Product 6', price: 69.99, image: 'https://picsum.photos/seed/6/300/200' },
    { id: 7, name: 'Product 7', price: 79.99, image: 'https://picsum.photos/seed/7/300/200' },
    { id: 8, name: 'Product 8', price: 89.99, image: 'https://picsum.photos/seed/8/300/200' },
  ];

  const addProduct = (product) => {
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

  const increaseQuantity = (productId) => {
    setCart(prevCart => {
      return prevCart.map(item =>
        item.id === productId
          ? { ...item, quantity: item.quantity + 1 }
          : item
      );
    });
  };

  const decreaseQuantity = (productId) => {
    setCart(prevCart => {
      return prevCart.map(item =>
        item.id === productId
          ? { ...item, quantity: item.quantity - 1 }
          : item
      ).filter(item => item.quantity > 0);
    });
  };

  const removeItem = (productId) => {
    setCart(prevCart => {
      return prevCart.filter(item => item.id !== productId);
    });
  };

  return (
    <div className="app">
      <ProductGrid products={products} onAddProduct={addProduct} />
      <CartPanel 
        cart={cart} 
        onIncreaseQuantity={increaseQuantity} 
        onDecreaseQuantity={decreaseQuantity} 
        onRemoveItem={removeItem} 
      />
    </div>
  );
};

export default App;
