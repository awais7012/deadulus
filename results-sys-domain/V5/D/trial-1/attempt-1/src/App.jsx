import React, { useState } from 'react';
import './App.css';

const products = [
  { id: 1, name: 'Smartphone', specs: '128GB, 6GB RAM', price: 799, stock: 10 },
  { id: 2, name: 'Laptop', specs: '16GB RAM, 512GB SSD', price: 1299, stock: 5 },
  { id: 3, name: 'Tablet', specs: '128GB, 4GB RAM', price: 499, stock: 8 },
  { id: 4, name: 'Smartwatch', specs: '1GB RAM, 32GB Storage', price: 299, stock: 12 },
  { id: 5, name: 'Headphones', specs: 'True Wireless', price: 199, stock: 15 },
  { id: 6, name: 'Camera', specs: '48MP, 10x Zoom', price: 699, stock: 3 },
  { id: 7, name: 'Keyboard', specs: 'Mechanical Switches', price: 99, stock: 20 },
  { id: 8, name: 'Mouse', specs: 'Gaming', price: 49, stock: 18 }
];

const App = () => {
  const [cart, setCart] = useState([]);

  const addToCart = (product) => {
    const existingItem = cart.find(item => item.id === product.id);
    if (existingItem) {
      setCart(cart.map(item => 
        item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else if (product.stock > 0) {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
  };

  const removeFromCart = (productId) => {
    setCart(cart.filter(item => item.id !== productId));
  };

  const updateQuantity = (productId, quantity) => {
    setCart(cart.map(item => 
      item.id === productId ? { ...item, quantity } : item
    ));
  };

  const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0).toFixed(2);

  return (
    <div className="App">
      <Header />
      <Hero />
      <ProductGrid products={products} addToCart={addToCart} />
      <CartDrawer cart={cart} removeFromCart={removeFromCart} updateQuantity={updateQuantity} subtotal={subtotal} />
      <Footer />
    </div>
  );
};

const Header = () => (
  <header className="header">
    <div className="store-name">Gadget Store</div>
    <div className="search-filter">Search/Filter</div>
    <div className="cart-button">Cart (0)</div>
  </header>
);

const Hero = () => (
  <div className="hero">
    <h1>Welcome to Gadget Store</h1>
    <p>Explore the latest gadgets</p>
  </div>
);

const ProductGrid = ({ products, addToCart }) => (
  <div className="product-grid">
    {products.map(product => (
      <ProductCard key={product.id} product={product} addToCart={addToCart} />
    ))}
  </div>
);

const ProductCard = ({ product, addToCart }) => (
  <div className="product-card">
    <div className="product-image">{product.stock > 0 ? '📱' : '🚫'}</div>
    <div className="product-name">{product.name}</div>
    <div className="product-specs">{product.specs}</div>
    <div className="product-price">${product.price.toFixed(2)}</div>
    <button className="add-to-cart" onClick={() => addToCart(product)}>
      Add to Cart
    </button>
  </div>
);

const CartDrawer = ({ cart, removeFromCart, updateQuantity, subtotal }) => (
  <div className="cart-drawer">
    <div className="cart-header">Cart</div>
    <div className="cart-items">
      {cart.length > 0 ? (
        cart.map(item => (
          <div key={item.id} className="cart-item">
            <div className="cart-item-name">{item.name}</div>
            <div className="cart-item-price">${item.price.toFixed(2)}</div>
            <div className="cart-item-quantity">
              <button onClick={() => updateQuantity(item.id, Math.max(item.quantity - 1, 1))}>-</button>
              <span>{item.quantity}</span>
              <button onClick={() => updateQuantity(item.id, Math.min(item.quantity + 1, item.stock))}>+</button>
            </div>
            <button onClick={() => removeFromCart(item.id)}>Remove</button>
          </div>
        ))
      ) : (
        <div className="cart-empty">Your cart is empty</div>
      )}
    </div>
    <div className="cart-subtotal">Subtotal: ${subtotal}</div>
    <button className="cart-checkout">Checkout</button>
  </div>
);

const Footer = () => (
  <footer className="footer">
    <div className="footer-links">
      <a href="#">Privacy Policy</a>
      <a href="#">Terms of Service</a>
      <a href="#">Contact</a>
    </div>
  </footer>
);

export default App;
