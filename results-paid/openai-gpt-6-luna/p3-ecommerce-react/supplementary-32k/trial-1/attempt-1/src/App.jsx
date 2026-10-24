import { useRef, useState } from 'react';
import './App.css';

const products = [
  {
    id: 1,
    name: 'The Sunday Mug',
    category: 'Ceramics',
    price: 24,
    emoji: '☕',
    art: 'mug',
    label: 'Bestseller',
  },
  {
    id: 2,
    name: 'Soft Form Vase',
    category: 'Objects',
    price: 38,
    emoji: '🏺',
    art: 'vase',
    label: 'Hand-finished',
  },
  {
    id: 3,
    name: 'Morning Light Candle',
    category: 'Home fragrance',
    price: 32,
    emoji: '🕯️',
    art: 'candle',
    label: 'New',
  },
  {
    id: 4,
    name: 'Everyday Tote',
    category: 'Accessories',
    price: 28,
    emoji: '👜',
    art: 'tote',
    label: '',
  },
  {
    id: 5,
    name: 'Little Cloud Bowl',
    category: 'Ceramics',
    price: 26,
    emoji: '🥣',
    art: 'bowl',
    label: '',
  },
  {
    id: 6,
    name: 'Sunday Market Print',
    category: 'Prints',
    price: 34,
    emoji: '🖼️',
    art: 'print',
    label: 'Limited',
  },
  {
    id: 7,
    name: 'Pebble Soap Set',
    category: 'Bath & body',
    price: 18,
    emoji: '🧼',
    art: 'soap',
    label: '',
  },
  {
    id: 8,
    name: 'Slow Morning Tea',
    category: 'Pantry',
    price: 22,
    emoji: '🍵',
    art: 'tea',
    label: '',
  },
];

const money = (amount) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);

function App() {
  const [cart, setCart] = useState({});
  const [justAdded, setJustAdded] = useState(null);
  const [notice, setNotice] = useState('');
  const cartRef = useRef(null);

  const cartCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);

  const cartItems = products
    .filter((product) => cart[product.id])
    .map((product) => ({ ...product, quantity: cart[product.id] }));

  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  const shipping = subtotal === 0 || subtotal >= 75 ? 0 : 6;
  const total = subtotal + shipping;
  const amountUntilFreeShipping = Math.max(0, 75 - subtotal);

  function addToCart(productId) {
    setCart((current) => ({
      ...current,
      [productId]: (current[productId] || 0) + 1,
    }));
    setJustAdded(productId);
    setNotice('');
    window.setTimeout(() => setJustAdded(null), 900);
  }

  function increaseQuantity(productId) {
    setCart((current) => ({
      ...current,
      [productId]: (current[productId] || 0) + 1,
    }));
  }

  function decreaseQuantity(productId) {
    setCart((current) => {
      const next = { ...current };
      if (next[productId] <= 1) {
        delete next[productId];
      } else {
        next[productId] -= 1;
      }
      return next;
    });
  }

  function removeFromCart(productId) {
    setCart((current) => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
  }

  function goToCart() {
    cartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleCheckout() {
    setNotice('Your bag is ready. Checkout is coming soon!');
  }

  return (
    <div className="storefront">
      <div className="announcement">
        <span>Thoughtful things for slower days</span>
        <span className="announcement-dot" aria-hidden="true">·</span>
        <span>Free shipping on orders over $75</span>
      </div>

      <header className="site-header">
        <a className="wordmark" href="#" aria-label="Sunday Supply home">
          sunday<span className="wordmark-dot">.</span>
          <span className="wordmark-subtitle">SUPPLY CO.</span>
        </a>

        <nav className="main-nav" aria-label="Main navigation">
          <a href="#shop">Shop all</a>
          <a href="#shop">Our favorites</a>
          <a href="#about">Our story</a>
        </nav>

        <button className="header-cart" type="button" onClick={goToCart}>
          <span className="bag-icon" aria-hidden="true">▱</span>
          <span>Bag</span>
          <span className="cart-count" aria-live="polite">{cartCount}</span>
        </button>
      </header>

      <main>
        <section className="hero" id="about">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> A little joy, every day</p>
            <h1>Good things for<br />the <em>everyday.</em></h1>
            <p className="hero-description">
              Useful, lovely things made to bring a little more calm to your
              everyday rituals.
            </p>
            <a className="text-link" href="#shop">
              Find your feel-good thing <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="hero-art" aria-label="A collection of thoughtfully made home goods">
            <div className="hero-sun" />
            <div className="hero-art-note">MADE FOR<br />SLOW LIVING</div>
            <span className="hero-object hero-object-one" aria-hidden="true">🏺</span>
            <span className="hero-object hero-object-two" aria-hidden="true">☕</span>
            <span className="hero-object hero-object-three" aria-hidden="true">🌿</span>
            <span className="hero-art-caption">A softer start to the day</span>
          </div>
          <div className="hero-index" aria-hidden="true">01 / 03</div>
        </section>

        <section className="shop-section" id="shop">
          <div className="section-heading">
            <div>
              <p className="eyebrow"><span className="eyebrow-line" /> The good stuff</p>
              <h2>Little things, <em>big feeling.</em></h2>
            </div>
            <p className="section-aside">A considered collection for home, self<br className="desktop-break" /> and all the moments in between.</p>
          </div>

          <div className="catalog-layout">
            <div className="product-grid">
              {products.map((product, index) => (
                <article className="product-card" key={product.id}>
                  <div className={`product-art art-${product.art}`}>
                    {product.label && <span className="product-label">{product.label}</span>}
                    <span className="product-number">0{index + 1}</span>
                    <span className="product-emoji" aria-hidden="true">{product.emoji}</span>
                    <span className="art-sparkle" aria-hidden="true">✳</span>
                  </div>
                  <div className="product-details">
                    <div>
                      <p className="product-category">{product.category}</p>
                      <h3>{product.name}</h3>
                    </div>
                    <span className="product-price">{money(product.price)}</span>
                  </div>
                  <button
                    className={`add-button ${justAdded === product.id ? 'is-added' : ''}`}
                    type="button"
                    onClick={() => addToCart(product.id)}
                    aria-label={`Add ${product.name} to bag`}
                  >
                    <span>{justAdded === product.id ? 'Added to bag' : 'Add to bag'}</span>
                    <span aria-hidden="true">{justAdded === product.id ? '✓' : '+'}</span>
                  </button>
                </article>
              ))}
            </div>

            <aside className="cart-panel" ref={cartRef} aria-label="Shopping bag">
              <div className="cart-panel-heading">
                <div>
                  <p className="eyebrow"><span className="eyebrow-line" /> Your edit</p>
                  <h2>Your bag <span>({cartCount})</span></h2>
                </div>
                <span className="cart-sparkle" aria-hidden="true">✳</span>
              </div>

              {cartCount === 0 ? (
                <div className="empty-cart">
                  <span className="empty-cart-icon" aria-hidden="true">♡</span>
                  <h3>A little room for good things.</h3>
                  <p>Your bag is empty for now. Find something lovely to bring home.</p>
                  <a href="#shop" className="empty-cart-link">Explore the collection <span aria-hidden="true">→</span></a>
                </div>
              ) : (
                <>
                  {amountUntilFreeShipping > 0 ? (
                    <div className="shipping-message">
                      <p>You’re <strong>{money(amountUntilFreeShipping)}</strong> away from free shipping</p>
                      <div className="shipping-track">
                        <span style={{ width: `${Math.min((subtotal / 75) * 100, 100)}%` }} />
                      </div>
                    </div>
                  ) : (
                    <div className="shipping-message shipping-unlocked">
                      <span aria-hidden="true">✳</span> You’ve unlocked free shipping!
                    </div>
                  )}

                  <div className="cart-items">
                    {cartItems.map((item) => (
                      <div className="cart-item" key={item.id}>
                        <div className={`cart-item-art art-${item.art}`} aria-hidden="true">
                          <span>{item.emoji}</span>
                        </div>
                        <div className="cart-item-info">
                          <h3>{item.name}</h3>
                          <p>{money(item.price)}</p>
                          <div className="quantity-control" aria-label={`Quantity for ${item.name}`}>
                            <button
                              type="button"
                              onClick={() => decreaseQuantity(item.id)}
                              aria-label={`Decrease ${item.name} quantity`}
                            >−</button>
                            <span aria-live="polite">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => increaseQuantity(item.id)}
                              aria-label={`Increase ${item.name} quantity`}
                            >+</button>
                          </div>
                        </div>
                        <div className="cart-item-end">
                          <span>{money(item.price * item.quantity)}</span>
                          <button
                            className="remove-button"
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            aria-label={`Remove ${item.name} from bag`}
                          >Remove</button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="order-summary">
                    <div><span>Subtotal</span><span>{money(subtotal)}</span></div>
                    <div><span>Shipping</span><span>{shipping === 0 ? 'Free' : money(shipping)}</span></div>
                    <div className="order-total"><strong>Total</strong><strong>{money(total)}</strong></div>
                  </div>
                  <button className="checkout-button" type="button" onClick={handleCheckout}>
                    Continue to checkout <span aria-hidden="true">→</span>
                  </button>
                  {notice && <p className="checkout-notice" role="status">{notice}</p>}
                  <p className="secure-note"><span aria-hidden="true">♡</span> Made with care, packed with love.</p>
                </>
              )}
            </aside>
          </div>
        </section>

        <section className="closing-note">
          <span aria-hidden="true">✳</span>
          <p>Take a breath. You’re right where you need to be.</p>
          <span aria-hidden="true">✳</span>
        </section>
      </main>

      <footer className="site-footer">
        <a className="wordmark footer-wordmark" href="#" aria-label="Sunday Supply home">
          sunday<span className="wordmark-dot">.</span>
          <span className="wordmark-subtitle">SUPPLY CO.</span>
        </a>
        <p>Good things, thoughtfully found.</p>
        <span>© 2024 Sunday Supply Co.</span>
      </footer>
    </div>
  );
}

export default App;
