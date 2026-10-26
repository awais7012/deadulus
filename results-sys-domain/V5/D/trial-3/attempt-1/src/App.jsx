import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'iPhone 13', specs: 'A15 Bionic Chip', price: 799, stock: 10 },
  { id: 2, name: 'Galaxy S21', specs: 'Snapdragon 888', price: 899, stock: 5 },
  { id: 3, name: 'Pixel 6', specs: 'Tensor', price: 699, stock: 7 },
  { id: 4, name: 'OnePlus 9', specs: 'Snapdragon 888', price: 749, stock: 3 },
  { id: 5, name: 'iPhone 12', specs: 'A14 Bionic Chip', price: 599, stock: 15 },
  { id: 6, name: 'Galaxy S20', specs: 'Exynos 990', price: 799, stock: 2 },
  { id: 7, name: 'Pixel 5', specs: 'Tensor', price: 499, stock: 10 },
  { id: 8, name: 'OnePlus 8T', specs: 'Snapdragon 865', price: 449, stock: 8 },
];

const App = () => {
  const [cart, setCart] = useState([]);

  const addToCart = (product) => {
    const existingItem = cart.find((item) => item.id === product.id);
    if (existingItem) {
      setCart(
        cart.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        )
      );
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
  };

  const removeFromCart = (productId) => {
    setCart(cart.filter((item) => item.id !== productId));
  };

  const increaseQuantity = (productId) => {
    setCart(
      cart.map((item) =>
        item.id === productId ? { ...item, quantity: item.quantity + 1 } : item
      )
    );
  };

  const decreaseQuantity = (productId) => {
    setCart(
      cart.map((item) =>
        item.id === productId && item.quantity > 1
          ? { ...item, quantity: item.quantity - 1 }
          : item
      )
    );
  };

  const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="App">
      <Header />
      <HeroBand />
      <ProductGrid products={products} addToCart={addToCart} />
      <CartDrawer cart={cart} removeFromCart={removeFromCart} increaseQuantity={increaseQuantity} decreaseQuantity={decreaseQuantity} subtotal={subtotal} />
      <Footer />
    </div>
  );
};

const Header = () => (
  <header className="header">
    <div className="store-name">Gadget Store</div>
    <div className="search-area">Search or filter</div>
    <div className="cart-button">Cart (0)</div>
  </header>
);

const HeroBand = () => (
  <div className="hero-band">
    <h1>Welcome to Gadget Store</h1>
    <p>Explore the latest in technology</p>
  </div>
);

const ProductGrid = ({ products, addToCart }) => (
  <div className="product-grid">
    {products.map((product) => (
      <ProductCard key={product.id} product={product} addToCart={addToCart} />
    ))}
  </div>
);

const ProductCard = ({ product, addToCart }) => (
  <div className="product-card">
    <div className="product-image">📱</div>
    <div className="product-name">{product.name}</div>
    <div className="product-specs">{product.specs}</div>
    <div className="product-price">${product.price.toFixed(2)}</div>
    <button className="add-to-cart" onClick={() => addToCart(product)}>
      Add to cart
    </button>
  </div>
);

const CartDrawer = ({ cart, removeFromCart, increaseQuantity, decreaseQuantity, subtotal }) => (
  <div className="cart-drawer">
    <div className="cart-header">Cart</div>
    <div className="cart-items">
      {cart.length > 0 ? (
        cart.map((item) => (
          <div key={item.id} className="cart-item">
            <div className="cart-item-name">{item.name}</div>
            <div className="cart-item-price">${item.price.toFixed(2)}</div>
            <div className="cart-item-quantity">
              <button onClick={() => decreaseQuantity(item.id)}>-</button>
              <span>{item.quantity}</span>
              <button onClick={() => increaseQuantity(item.id)}>+</button>
            </div>
            <button onClick={() => removeFromCart(item.id)}>Remove</button>
          </div>
        ))
      ) : (
        <div className="empty-state">Your cart is empty</div>
      )}
    </div>
    <div className="cart-subtotal">Subtotal: ${subtotal.toFixed(2)}</div>
    <button className="checkout-button">Checkout</button>
  </div>
);

const Footer = () => (
  <footer className="footer">
    <a href="#">Privacy Policy</a>
    <a href="#">Terms of Service</a>
  </footer>
);

export default App;
