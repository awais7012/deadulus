// Import necessary hooks and components
import React, { useState } from 'react';
import { products } from './data';
import './index.css';

// Main App component
function App() {
  const [cart, setCart] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);

  // Helper function to add a product to the cart
  const addToCart = (product) => {
    if (!selectedSize) {
      alert('Please select a size');
      return;
    }
    setCart((prevCart) =>
      prevCart.some((item) => item.id === product.id && item.size === selectedSize)
        ? prevCart.map((item) =>
            item.id === product.id && item.size === selectedSize
              ? { ...item, quantity: item.quantity + 1 }
              : item
          )
        : [...prevCart, { ...product, size: selectedSize, quantity: 1 }]
    );
    setSelectedSize(null);
  };

  // Helper function to remove a product from the cart
  const removeFromCart = (id) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== id));
  };

  // Helper function to update the quantity of a product in the cart
  const updateQuantity = (id, quantity) => {
    setCart((prevCart) =>
      prevCart.map((item) =>
        item.id === id ? { ...item, quantity: Math.max(1, quantity) } : item
      )
    );
  };

  // Calculate the total price of the cart
  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="app">
      <Header cartCount={cart.length} />
      <main className="main">
        <ProductGrid products={products} addToCart={addToCart} setSelectedSize={setSelectedSize} />
        <Cart cart={cart} removeFromCart={removeFromCart} updateQuantity={updateQuantity} total={total} />
      </main>
      <Footer />
    </div>
  );
}

// Header component
function Header({ cartCount }) {
  return (
    <header className="header">
      <h1>Sneaker Store</h1>
      <div className="cart">
        <button>Cart ({cartCount})</button>
      </div>
    </header>
  );
}

// ProductGrid component
function ProductGrid({ products, addToCart, setSelectedSize }) {
  return (
    <section className="product-grid">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} addToCart={addToCart} setSelectedSize={setSelectedSize} />
      ))}
    </section>
  );
}

// ProductCard component
function ProductCard({ product, addToCart, setSelectedSize }) {
  return (
    <div className="product-card">
      <div className="product-image">👟</div>
      <h2>{product.name}</h2>
      <p>{product.brand}</p>
      <p>${product.price.toFixed(2)}</p>
      <select value={selectedSize} onChange={(e) => setSelectedSize(e.target.value)}>
        <option value="">Select Size</option>
        {product.sizes.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
      <button type="button" onClick={() => addToCart(product)}>
        Add to Cart
      </button>
    </div>
  );
}

// Cart component
function Cart({ cart, removeFromCart, updateQuantity, total }) {
  return (
    <aside className="cart-drawer">
      <h2>Cart</h2>
      {cart.length > 0 ? (
        <ul>
          {cart.map((item) => (
            <li key={item.id}>
              {item.name} - {item.size} - ${item.price.toFixed(2)} x {item.quantity} = ${(
                item.price * item.quantity
              ).toFixed(2)}
              <button type="button" onClick={() => removeFromCart(item.id)}>
                Remove
              </button>
              <button type="button" onClick={() => updateQuantity(item.id, item.quantity - 1)}>
                -
              </button>
              <button type="button" onClick={() => updateQuantity(item.id, item.quantity + 1)}>
                +
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>No items in cart</p>
      )}
      <p>Total: ${total.toFixed(2)}</p>
      <button type="button">Checkout</button>
    </aside>
  );
}

// Footer component
function Footer() {
  return (
    <footer className="footer">
      <p>&copy; 2023 Sneaker Store</p>
    </footer>
  );
}

export default App;
