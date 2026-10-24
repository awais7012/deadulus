import { useEffect, useRef, useState } from "react";
import "./App.css";

const products = [
  {
    id: 1,
    name: "Everyday Tote",
    category: "Accessories",
    price: 38,
    emoji: "👜",
    color: "peach",
    description: "Room for the little things",
  },
  {
    id: 2,
    name: "Cloud Knit",
    category: "Clothing",
    price: 64,
    emoji: "🧶",
    color: "lavender",
    description: "Your new favorite layer",
  },
  {
    id: 3,
    name: "Sunday Mug",
    category: "Home",
    price: 24,
    emoji: "☕",
    color: "butter",
    description: "Make slow mornings yours",
  },
  {
    id: 4,
    name: "Soft Glow Candle",
    category: "Home",
    price: 32,
    emoji: "🕯️",
    color: "sage",
    description: "A little calm, anywhere",
  },
  {
    id: 5,
    name: "Daydream Journal",
    category: "Stationery",
    price: 18,
    emoji: "📔",
    color: "blue",
    description: "For thoughts worth keeping",
  },
  {
    id: 6,
    name: "Weekend Shades",
    category: "Accessories",
    price: 46,
    emoji: "🕶️",
    color: "pink",
    description: "A sunnier point of view",
  },
  {
    id: 7,
    name: "Little Bloom Vase",
    category: "Home",
    price: 29,
    emoji: "🌷",
    color: "lilac",
    description: "A home for happy stems",
  },
  {
    id: 8,
    name: "Everywhere Bottle",
    category: "Accessories",
    price: 34,
    emoji: "💧",
    color: "mint",
    description: "Stay refreshed, beautifully",
  },
];

function CartIcon() {
  return (
    <svg
      aria-hidden="true"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
    >
      <path
        d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.5L22 8H6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="20" r="1.4" fill="currentColor" />
      <circle cx="18" cy="20" r="1.4" fill="currentColor" />
    </svg>
  );
}

function App() {
  const [cart, setCart] = useState({});
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef(null);

  useEffect(() => {
    return () => window.clearTimeout(noticeTimer.current);
  }, []);

  const cartItems = products
    .filter((product) => cart[product.id])
    .map((product) => ({ ...product, quantity: cart[product.id] }));

  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const total = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  function showNotice(message) {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 2600);
  }

  function addToCart(product) {
    setCart((current) => ({
      ...current,
      [product.id]: (current[product.id] || 0) + 1,
    }));
    showNotice(`${product.name} added to your bag`);
  }

  function updateQuantity(productId, change) {
    setCart((current) => {
      const nextQuantity = (current[productId] || 0) + change;
      const updated = { ...current };

      if (nextQuantity <= 0) {
        delete updated[productId];
      } else {
        updated[productId] = nextQuantity;
      }

      return updated;
    });
  }

  function removeItem(productId) {
    setCart((current) => {
      const updated = { ...current };
      delete updated[productId];
      return updated;
    });
  }

  function goToCart() {
    document.getElementById("cart-panel")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  return (
    <div className="storefront">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Morrow home">
          <span className="brand-mark">m</span>
          <span>morrow</span>
        </a>

        <nav className="header-links" aria-label="Main navigation">
          <a href="#shop">Shop</a>
          <a href="#our-picks">Our picks</a>
        </nav>

        <button className="header-cart" onClick={goToCart} type="button">
          <CartIcon />
          <span>Bag</span>
          <span className="cart-badge">{itemCount}</span>
        </button>
      </header>

      <main id="top">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              GOOD THINGS, MADE FOR EVERYDAY
            </div>
            <h1 id="hero-title">
              Find your
              <br />
              <span>everyday lovely.</span>
            </h1>
            <p>
              Thoughtful little upgrades for your home, your routine, and
              everywhere in between.
            </p>
            <a className="primary-link" href="#shop">
              Explore the collection <span aria-hidden="true">↘</span>
            </a>
          </div>

          <div className="hero-art" aria-label="A collection of lovely things">
            <div className="hero-sun" />
            <div className="hero-note">a softer kind<br />of everyday</div>
            <div className="hero-object hero-object-one">🪴</div>
            <div className="hero-object hero-object-two">☕</div>
            <div className="hero-object hero-object-three">🕯️</div>
            <span className="sparkle sparkle-one">✳</span>
            <span className="sparkle sparkle-two">✦</span>
          </div>

          <div className="hero-footnote">
            <span>01 — 08</span>
            <span>Small joys, thoughtfully found</span>
          </div>
        </section>

        <section className="shop-layout" id="shop">
          <div className="catalog">
            <div className="section-heading" id="our-picks">
              <div>
                <span className="eyebrow">THE MORROW EDIT</span>
                <h2>Good things for you</h2>
                <p>A few favorites to make an ordinary day feel special.</p>
              </div>
              <span className="product-count">08 lovely finds</span>
            </div>

            <div className="product-grid">
              {products.map((product, index) => (
                <article className="product-card" key={product.id}>
                  <div
                    className={`product-art ${product.color}`}
                    aria-label={`${product.name} illustration`}
                    role="img"
                  >
                    <span className="product-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="product-emoji" aria-hidden="true">
                      {product.emoji}
                    </span>
                    <span className="art-sparkle" aria-hidden="true">✳</span>
                  </div>

                  <div className="product-info">
                    <div className="product-title-row">
                      <div>
                        <span className="product-category">{product.category}</span>
                        <h3>{product.name}</h3>
                      </div>
                      <span className="product-price">${product.price}</span>
                    </div>
                    <div className="product-bottom-row">
                      <p>{product.description}</p>
                      <button
                        className="add-button"
                        type="button"
                        onClick={() => addToCart(product)}
                        aria-label={`Add ${product.name} to bag`}
                      >
                        <span aria-hidden="true">+</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <aside className="cart-panel" id="cart-panel" aria-label="Shopping bag">
            <div className="cart-heading">
              <div>
                <span className="eyebrow">YOUR GOOD THINGS</span>
                <h2>Your bag <span>({itemCount})</span></h2>
              </div>
              <span className="cart-heading-icon"><CartIcon /></span>
            </div>

            {cartItems.length === 0 ? (
              <div className="empty-cart">
                <div className="empty-cart-art" aria-hidden="true">🛍️</div>
                <h3>Your bag is taking a little break.</h3>
                <p>Add something lovely and it’ll show up here.</p>
                <a href="#shop" className="text-link">Find your favorite <span>↗</span></a>
              </div>
            ) : (
              <>
                <div className="cart-items">
                  {cartItems.map((item) => (
                    <div className="cart-item" key={item.id}>
                      <div
                        className={`cart-item-art ${item.color}`}
                        aria-hidden="true"
                      >
                        {item.emoji}
                      </div>
                      <div className="cart-item-details">
                        <div className="cart-item-top">
                          <div>
                            <h3>{item.name}</h3>
                            <span>${item.price} each</span>
                          </div>
                          <button
                            className="remove-button"
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label={`Remove ${item.name} from bag`}
                          >
                            ×
                          </button>
                        </div>
                        <div className="cart-item-bottom">
                          <div className="quantity-control" aria-label={`Quantity: ${item.quantity}`}>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, -1)}
                              aria-label={`Decrease ${item.name} quantity`}
                            >
                              −
                            </button>
                            <span>{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, 1)}
                              aria-label={`Increase ${item.name} quantity`}
                            >
                              +
                            </button>
                          </div>
                          <strong>${(item.price * item.quantity).toFixed(2)}</strong>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="cart-summary">
                  <div className="shipping-note">
                    <span aria-hidden="true">✦</span>
                    <p>You’re one step closer to a little everyday lovely.</p>
                  </div>
                  <div className="subtotal-row">
                    <span>Subtotal</span>
                    <strong>${total.toFixed(2)}</strong>
                  </div>
                  <p className="shipping-caption">Shipping and taxes calculated at checkout.</p>
                  <button
                    className="checkout-button"
                    type="button"
                    onClick={() => showNotice("Your checkout is ready for its next step")}
                  >
                    Continue to checkout <span aria-hidden="true">→</span>
                  </button>
                </div>
              </>
            )}

            <div className="cart-footer-note">
              <span aria-hidden="true">♡</span> Made for the moments in between
            </div>
          </aside>
        </section>

        <footer className="site-footer">
          <a className="brand footer-brand" href="#top">
            <span className="brand-mark">m</span>
            <span>morrow</span>
          </a>
          <p>A little lovely goes a long way.</p>
          <span>© 2024 Morrow Goods</span>
        </footer>
      </main>

      <div className={`toast ${notice ? "toast-visible" : ""}`} role="status" aria-live="polite">
        <span className="toast-check">✓</span>
        {notice}
      </div>
    </div>
  );
}

export default App;
