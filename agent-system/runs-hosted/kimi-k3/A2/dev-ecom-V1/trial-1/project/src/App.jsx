import { useMemo, useReducer, useState } from 'react';
import Header from './components/Header';
import FilterChips from './components/FilterChips';
import ProductGrid from './components/ProductGrid';
import CartPanel from './components/CartPanel';
import { products } from './data';

function cartReducer(state, action) {
  switch (action.type) {
    case 'add':
      return state.some((item) => item.id === action.id)
        ? state.map((item) =>
            item.id === action.id ? { ...item, qty: item.qty + 1 } : item
          )
        : [...state, { id: action.id, qty: 1 }];
    case 'increment':
      return state.map((item) =>
        item.id === action.id ? { ...item, qty: item.qty + 1 } : item
      );
    case 'decrement':
      return state.map((item) =>
        item.id === action.id ? { ...item, qty: Math.max(1, item.qty - 1) } : item
      );
    case 'remove':
      return state.filter((item) => item.id !== action.id);
    case 'clear':
      return [];
    default:
      return state;
  }
}

export default function App() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [activeFilter, setActiveFilter] = useState('all');
  const [isCartOpen, setIsCartOpen] = useState(false);

  const filteredProducts = useMemo(
    () =>
      activeFilter === 'all'
        ? products
        : products.filter((product) => product.roast === activeFilter),
    [activeFilter]
  );

  const cartItems = useMemo(
    () =>
      cart
        .map((line) => {
          const product = products.find((p) => p.id === line.id);
          return product ? { ...product, qty: line.qty } : null;
        })
        .filter(Boolean),
    [cart]
  );

  const cartCount = cart.reduce((sum, line) => sum + line.qty, 0);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.price * item.qty, 0) || 0;

  return (
    <>
      <Header cartCount={cartCount} onCartToggle={() => setIsCartOpen((open) => !open)} />

      <main>
        <section className="hero">
          <div className="container">
            <p className="hero-eyebrow">Small-batch · Roasted weekly</p>
            <h1>Fresh coffee, roasted to order.</h1>
            <p className="hero-sub">
              Eight single origins and blends from our Portland roastery — every bag
              shipped within 24 hours of roasting.
            </p>
          </div>
        </section>

        <div className="container">
          <FilterChips activeFilter={activeFilter} onChange={setActiveFilter} />
          <ProductGrid
            products={filteredProducts}
            activeFilter={activeFilter}
            onAdd={(id) => dispatch({ type: 'add', id })}
          />
        </div>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <span>☕ Roast &amp; Co. — Portland, OR</span>
          <span>Free shipping on orders over $40 · Roasted every Tuesday</span>
        </div>
      </footer>

      <CartPanel
        isOpen={isCartOpen}
        items={cartItems}
        total={cartTotal}
        onClose={() => setIsCartOpen(false)}
        onIncrement={(id) => dispatch({ type: 'increment', id })}
        onDecrement={(id) => dispatch({ type: 'decrement', id })}
        onRemove={(id) => dispatch({ type: 'remove', id })}
        onPlaceOrder={() => dispatch({ type: 'clear' })}
      />
    </>
  );
}
