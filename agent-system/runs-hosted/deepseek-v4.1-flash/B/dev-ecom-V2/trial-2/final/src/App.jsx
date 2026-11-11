import { useState } from 'react';
import ProductGrid from './components/ProductGrid';
import CartPanel from './components/CartPanel';
import './App.css';

const PRODUCTS = [
  {
    id: 1,
    name: 'Air Max 270',
    brand: 'Nike',
    price: 150,
    sizes: [7, 8, 9, 10, 11, 12],
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&h=400&fit=crop',
  },
  {
    id: 2,
    name: 'Ultraboost 22',
    brand: 'Adidas',
    price: 190,
    sizes: [6, 7, 8, 9, 10, 11],
    image: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?w=400&h=400&fit=crop',
  },
  {
    id: 3,
    name: 'Chuck Taylor All Star',
    brand: 'Converse',
    price: 65,
    sizes: [5, 6, 7, 8, 9, 10, 11, 12],
    image: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?w=400&h=400&fit=crop',
  },
  {
    id: 4,
    name: 'Suede Classic',
    brand: 'Puma',
    price: 75,
    sizes: [7, 8, 9, 10, 11],
    image: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?w=400&h=400&fit=crop',
  },
  {
    id: 5,
    name: '574 Core',
    brand: 'New Balance',
    price: 90,
    sizes: [6, 7, 8, 9, 10, 11, 12],
    image: 'https://images.unsplash.com/photo-1539185441755-769473a23570?w=400&h=400&fit=crop',
  },
  {
    id: 6,
    name: 'Classic Leather',
    brand: 'Reebok',
    price: 85,
    sizes: [7, 8, 9, 10, 11, 12],
    image: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=400&h=400&fit=crop',
  },
  {
    id: 7,
    name: 'Gel-Kayano 29',
    brand: 'ASICS',
    price: 160,
    sizes: [6, 7, 8, 9, 10, 11],
    image: 'https://images.unsplash.com/photo-1551107696-a4b0c5a0d9a2?w=400&h=400&fit=crop',
  },
  {
    id: 8,
    name: 'RS-X Reinvention',
    brand: 'Puma',
    price: 110,
    sizes: [7, 8, 9, 10, 11, 12],
    image: 'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=400&h=400&fit=crop',
  },
];

function App() {
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const addToCart = (product, size) => {
    setCart((prev) => {
      const existing = prev.find(
        (item) => item.product.id === product.id && item.size === size
      );
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id && item.size === size
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, size, quantity: 1 }];
    });
    setIsCartOpen(true);
  };

  const increaseQty = (productId, size) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId && item.size === size
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    );
  };

  const decreaseQty = (productId, size) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId && item.size === size
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeItem = (productId, size) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.product.id === productId && item.size === size)
      )
    );
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-mark">👟</span>
            <span className="logo-text">SoleMate</span>
          </div>
          <button
            className="cart-button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open cart"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            {totalItems > 0 && <span className="cart-badge">{totalItems}</span>}
          </button>
        </div>
      </header>

      <main className="main">
        <div className="hero">
          <h1>Step Into Something New</h1>
          <p>Premium sneakers for every stride. Pick your size and go.</p>
        </div>
        <ProductGrid products={PRODUCTS} onAddToCart={addToCart} />
      </main>

      <CartPanel
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onIncrease={increaseQty}
        onDecrease={decreaseQty}
        onRemove={removeItem}
        totalPrice={totalPrice}
        totalItems={totalItems}
      />
    </div>
  );
}

export default App;
