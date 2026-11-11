import { useMemo, useReducer, useState } from 'react';
import { products, roastFilters } from './data';
import FilterChips from './FilterChips';
import ProductCard from './ProductCard';
import CartPanel from './CartPanel';

function cartReducer(state, action) {
  switch (action.type) {
    case 'add':
      return state.some((i) => i.id === action.id)
        ? state.map((i) => (i.id === action.id ? { ...i, qty: i.qty + 1 } : i))
        : [...state, { id: action.id, qty: 1 }];
    case 'increase':
      return state.map((i) => (i.id === action.id ? { ...i, qty: i.qty + 1 } : i));
    case 'decrease':
      return state.map((i) =>
        i.id === action.id ? { ...i, qty: Math.max(1, i.qty - 1) } : i
      );
    case 'remove':
      return state.filter((i) => i.id !== action.id);
    case 'clear':
      return [];
    default:
      return state;
  }
}

export default function App() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [filter, setFilter] = useState('all');
  const [cartOpen, setCartOpen] = useState(false);

  const counts = useMemo(() => {
    const c = { all: products.length };
    for (const p of products) c[p.roast] = (c[p.roast] || 0) + 1;
    return c;
  }, []);

  const visible = useMemo(
    () => (filter === 'all' ? products : products.filter((p) => p.roast === filter)),
    [filter]
  );

  const totalCount = cart.reduce((sum, i) => sum + i.qty, 0) || 0;

  const qtyFor = (id) => {
    const found = cart.find((i) => i.id === id);
    return found ? found.qty : 0;
  };

  return (
    <div className="app">
      <header className="header">
        <div className="container header__inner">
          <a className="brand" href="#top">
            <span className="brand__mark" aria-hidden="true">☕</span>
            <span className="brand__text">
              <span className="brand__name">Roast &amp; Co.</span>
              <span className="brand__tag">Small-batch coffee roasters</span>
            </span>
          </a>
          <button
            type="button"
            className="btn btn--primary cart-btn"
            onClick={() => setCartOpen(true)}
            aria-label={`Open cart, ${totalCount} item${totalCount === 1 ? '' : 's'}`}
          >
            <span aria-hidden="true">🛒</span>
            <span className="cart-btn__label">Cart</span>
            <span className="cart-btn__badge">{totalCount}</span>
          </button>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="container">
            <p className="hero__eyebrow">Freshly roasted every Tuesday</p>
            <h1 className="hero__title">Coffee worth waking up for.</h1>
            <p className="hero__lead">
              Eight single-origin and blend coffees, roasted in small batches and
              shipped within 48 hours. Pick your roast, we&apos;ll do the rest.
            </p>
          </div>
        </section>

        <section className="section" aria-labelledby="shop-heading">
          <div className="container">
            <div className="section__head">
              <div>
                <h2 id="shop-heading" className="section__title">Shop the roast</h2>
                <p className="section__sub muted">
                  Showing {visible.length} of {products.length} coffees
                </p>
              </div>
            </div>

            <FilterChips
              filters={roastFilters}
              selected={filter}
              onSelect={setFilter}
              counts={counts}
            />

            {visible.length === 0 ? (
              <div className="empty empty--inline">
                <span className="empty__emoji" aria-hidden="true">🔍</span>
                <h3>No coffees match that roast</h3>
                <p className="muted">Try a different roast level.</p>
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => setFilter('all')}
                >
                  Show all roasts
                </button>
              </div>
            ) : (
              <div className="grid">
                {visible.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    onAdd={(id) => dispatch({ type: 'add', id })}
                    inCartQty={qtyFor(p.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer__inner">
          <div>
            <p className="footer__brand">Roast &amp; Co.</p>
            <p className="muted footer__line">
              14 Kiln Street, Portland, OR · Open daily 7am – 6pm
            </p>
          </div>
          <p className="muted footer__line">
            © {new Date().getFullYear()} Roast &amp; Co. All rights reserved.
          </p>
        </div>
      </footer>

      <CartPanel
        open={cartOpen}
        items={cart}
        products={products}
        onClose={() => setCartOpen(false)}
        onIncrease={(id) => dispatch({ type: 'increase', id })}
        onDecrease={(id) => dispatch({ type: 'decrease', id })}
        onRemove={(id) => dispatch({ type: 'remove', id })}
        onCheckout={() => dispatch({ type: 'clear' })}
      />
    </div>
  );
}
