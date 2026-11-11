import { useState, useReducer } from 'react';
import { products } from './data';
import Header from './components/Header';
import Hero from './components/Hero';
import FilterChips from './components/FilterChips';
import ProductGrid from './components/ProductGrid';
import CartDrawer from './components/CartDrawer';
import Footer from './components/Footer';

function cartReducer(state, action) {
  switch (action.type) {
    case 'add':
      return state.some(item => item.id === action.id)
        ? state.map(item =>
            item.id === action.id ? { ...item, qty: item.qty + 1 } : item
          )
        : [...state, { id: action.id, qty: 1 }];
    case 'increment':
      return state.map(item =>
        item.id === action.id ? { ...item, qty: item.qty + 1 } : item
      );
    case 'decrement':
      return state.map(item =>
        item.id === action.id && item.qty > 1
          ? { ...item, qty: item.qty - 1 }
          : item
      );
    case 'remove':
      return state.filter(item => item.id !== action.id);
    case 'clear':
      return [];
    default:
      return state;
  }
}

export default function App() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');

  const filteredProducts = activeFilter === 'all'
    ? products
    : products.filter(p => p.roast === activeFilter);

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  const handleAddToCart = (id) => {
    dispatch({ type: 'add', id });
  };

  return (
    <div className="app">
      <Header cartCount={cartCount} onCartClick={() => setIsCartOpen(true)} />
      <main>
        <Hero />
        <section className="products-section">
          <div className="container">
            <h2>Our Coffee Selection</h2>
            <p className="section-subtitle">
              Freshly roasted beans sourced from the world's finest coffee regions
            </p>
            <FilterChips activeFilter={activeFilter} onFilterChange={setActiveFilter} />
            <ProductGrid products={filteredProducts} onAddToCart={handleAddToCart} />
          </div>
        </section>
      </main>
      <Footer />
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        dispatch={dispatch}
      />
    </div>
  );
}
