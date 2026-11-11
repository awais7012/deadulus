import { useState } from 'react';
import ProductGrid from './components/ProductGrid';
import CartPanel from './components/CartPanel';
import './App.css';

const PRODUCTS = [
  {
    id: 1,
    name: 'Air Max 90',
    brand: 'Nike',
    price: 129.99,
    sizes: [7, 8, 9, 10, 11, 12],
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&h=400&fit=crop',
  },
  {
    id: 2,
    name: 'Ultraboost 22',
    brand: 'Adidas',
    price: 189.99,
    sizes: [6, 7, 8, 9, 10, 11],
    image: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?w=400&h=400&fit=crop',
  },
  {
    id: 3,
    name: 'Chuck Taylor All Star',
    brand: 'Converse',
    price: 64.99,
    sizes: [5, 6, 7, 8, 9, 10, 11, 12],
    image: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?w=400&h=400&fit=crop',
  },
  {
    id: 4,
    name: 'Suede Classic',
    brand: 'Puma',
    price: 74.99,
    sizes: [7, 8, 9, 10, 11],
    image: 'https://images.unsplash.com/photo-1600269452121-4f2416e55c28?w=400&h=400&fit=crop',
  },
  {
    id: 5,
    name: '574 Core',
    brand: 'New Balance',
    price: 89.99,
    sizes: [6, 7, 8, 9, 10, 11, 12],
    image: 'https://images.unsplash.com/photo-1539185441755-769473a23570?w=400&h=400&fit=crop',
  },
  {
    id: 6,
    name: 'Classic Leather',
    brand: 'Reebok',
    price: 79.99,
    sizes: [7, 8, 9, 10, 11, 12],
    image: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=400&h=400&fit=crop',
  },
  {
    id: 7,
    name: 'Gel-Kayano 29',
    brand: 'ASICS',
    price: 159.99,
    sizes: [6, 7, 8, 9, 10, 11],
    image: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?w=400&h=400&fit=crop',
  },
  {
    id: 8,
    name: 'Old Skool',
    brand: 'Vans',
    price: 69.99,
    sizes: [5, 6, 7, 8, 9, 10, 11, 12],
    image: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=400&h=400&fit=crop',
  },
];

export default function App() {
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);

  const addToCart = (product, size) => {
    setCart((prev) => {
      const existing = prev.find(
        (item) => item.id === product.id && item.size === size
      );
      if (existing) {
        return prev.map((item) =>
          item.id === product.id && item.size === size
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { ...product, size, quantity: 1 }];
    });
  };

  const increaseQty = (id, size) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === id && item.size === size
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    );
  };

  const decreaseQty = (id, size) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id && item.size === size
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeItem = (id, size) => {
    setCart((prev) =>
      prev.filter((item) => !(item.id === id && item.size === size))
    );
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-icon">👟</span>
            <span className="logo-text">SoleMate</span>
          </div>
          <button
            className="cart-button"
            onClick={() => setCartOpen(true)}
            aria-label="Open cart"
          >
            <span className="cart-icon">🛒</span>
            <span>Cart</span>
            {totalItems > 0 && (
              <span className="cart-badge">{totalItems}</span>
            )}
          </button>
        </div>
      </header>

      <main className="main">
        <div className="hero">
          <h1>Step Into Style</h1>
          <p>Premium sneakers for every stride. Pick your size, add to cart, and go.</p>
        </div>
        <ProductGrid products={PRODUCTS} onAddToCart={addToCart} />
      </main>

      <CartPanel
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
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
