import { useEffect, useMemo, useState } from "react";
import "./App.css";

const products = [
  {
    id: 1,
    name: "Cloud Nine Headphones",
    category: "Tech",
    price: 89,
    emoji: "🎧",
    color: "lavender",
    tag: "Bestseller",
    description: "Sound that feels like a getaway.",
  },
  {
    id: 2,
    name: "Sunday Ceramic Mug",
    category: "Home",
    price: 24,
    emoji: "☕",
    color: "peach",
    tag: "Small-batch",
    description: "Your slow-morning essential.",
  },
  {
    id: 3,
    name: "Daylight Desk Lamp",
    category: "Home",
    price: 68,
    emoji: "💡",
    color: "lemon",
    tag: "Just landed",
    description: "A little sunshine for your desk.",
  },
  {
    id: 4,
    name: "Everywhere Tote",
    category: "Accessories",
    price: 38,
    emoji: "👜",
    color: "mint",
    tag: "Customer favorite",
    description: "Room for all the little things.",
  },
  {
    id: 5,
    name: "Orbit Everyday Watch",
    category: "Accessories",
    price: 115,
    emoji: "⌚",
    color: "blue",
    tag: "Bestseller",
    description: "Made for wherever today takes you.",
  },
  {
    id: 6,
    name: "Pocket Sound Speaker",
    category: "Tech",
    price: 54,
    emoji: "🔊",
    color: "rose",
    tag: "Travel-ready",
    description: "Big mood. Tiny speaker.",
  },
  {
    id: 7,
    name: "Sunday Lounge Chair",
    category: "Home",
    price: 249,
    emoji: "🪑",
    color: "sage",
    tag: "Feel-good find",
    description: "Your new favorite corner.",
  },
  {
    id: 8,
    name: "Film Day Mini Camera",
    category: "Tech",
    price: 79,
    emoji: "📷",
    color: "lilac",
    tag: "Just landed",
    description: "Keep the good days close.",
  },
];

const categories = ["Everything", "Home", "Tech", "Accessories"];

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function App() {
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState("Everything");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesCategory =
        activeCategory === "Everything" ||
        product.category === activeCategory;
      const searchableText =
        `${product.name} ${product.category} ${product.description}`.toLowerCase();
      const matchesSearch = !query || searchableText.includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, search]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const subtotal = cart.reduce((sum, item) => {
    const product = products.find((entry) => entry.id === item.id);
    return sum + (product ? product.price * item.quantity : 0);
  }, 0);

  const shipping = subtotal === 0 || subtotal >= 75 ? 0 : 6;
  const total = subtotal + shipping;
  const amountUntilFreeShipping = Math.max(0, 75 - subtotal);

  useEffect(() => {
    if (!toast) return undefined;

    const timeout = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (!cartOpen) return undefined;

    function closeOnEscape(event) {
      if (event.key === "Escape") setCartOpen(false);
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [cartOpen]);

  function addToCart(product) {
    setCart((currentCart) => {
      const existingItem = currentCart.find((item) => item.id === product.id);

      if (existingItem) {
        return currentCart.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }

      return [...currentCart, { id: product.id, quantity: 1 }];
    });

    setToast(`${product.name} added to your bag`);
  }

  function changeQuantity(id, amount) {
    setCart((currentCart) =>
      currentCart
        .map((item) =>
          item.id === id
            ? { ...item, quantity: item.quantity + amount }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }

  function removeFromCart(id) {
    setCart((currentCart) => currentCart.filter((item) => item.id !== id));
  }

  function checkout() {
    setToast("Your checkout is ready for the next step ✨");
  }

  return (
    <div className="store">
      <div className="announcement">
        <span aria-hidden="true">✳</span>
        A little joy, delivered. Free shipping over $75.
      </div>

      <header className="site-header">
        <a className="wordmark" href="#top" aria-label="Good Things home">
          <span className="wordmark-icon" aria-hidden="true">
            g
          </span>
          good things<span className="wordmark-period">.</span>
        </a>

        <nav className="header-links" aria-label="Main navigation">
          <a href="#shop">Shop all</a>
          <a href="#our-story">Our little story</a>
        </nav>

        <button
          className="cart-trigger"
          type="button"
          onClick={() => setCartOpen(true)}
          aria-label={`Open shopping bag, ${cartCount} items`}
        >
          <span className="bag-icon" aria-hidden="true">
            ♧
          </span>
          <span className="cart-trigger-label">Your bag</span>
          <span className="cart-count">{cartCount}</span>
        </button>
      </header>

      <main id="top">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <span aria-hidden="true" />
              THE FEEL-GOOD FINDS EDIT
            </p>
            <h1 id="hero-title">
              Good things
              <br />
              for <em>every day.</em>
            </h1>
            <p className="hero-description">
              Thoughtful little upgrades for your home, your routine, and
              everywhere in between.
            </p>
            <a className="hero-link" href="#shop">
              Find your good thing <span aria-hidden="true">↘</span>
            </a>
          </div>

          <div
            className="hero-art"
            role="img"
            aria-label="A cheerful collection of everyday finds"
          >
            <div className="hero-sun" />
            <div className="hero-sticker">
              made for
              <br />
              your everyday
            </div>
            <div className="hero-object hero-object-one" aria-hidden="true">
              ☕
            </div>
            <div className="hero-object hero-object-two" aria-hidden="true">
              🪴
            </div>
            <div className="hero-object hero-object-three" aria-hidden="true">
              🎧
            </div>
            <div className="hero-scribble" aria-hidden="true">
              ✳
            </div>
            <span className="hero-art-caption">
              A little lovely goes a long way.
            </span>
          </div>
        </section>

        <section
          className="shop-section"
          id="shop"
          aria-labelledby="shop-title"
        >
          <div className="section-heading">
            <div>
              <p className="eyebrow section-eyebrow">THE GOOD STUFF</p>
              <h2 id="shop-title">A few things we love.</h2>
            </div>

            <label className="search-box">
              <span className="search-icon" aria-hidden="true">
                ⌕
              </span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Find something lovely"
                aria-label="Search products"
              />
            </label>
          </div>

          <div className="shop-toolbar">
            <div
              className="category-tabs"
              role="group"
              aria-label="Filter by category"
            >
              {categories.map((category) => (
                <button
                  className={`category-tab ${
                    activeCategory === category ? "is-active" : ""
                  }`}
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  aria-pressed={activeCategory === category}
                >
                  {category}
                </button>
              ))}
            </div>

            <p className="result-count" aria-live="polite">
              {filteredProducts.length} lovely{" "}
              {filteredProducts.length === 1 ? "find" : "finds"}
            </p>
          </div>

          {filteredProducts.length > 0 ? (
            <div className="product-grid">
              {filteredProducts.map((product) => (
                <article className="product-card" key={product.id}>
                  <div className={`product-art art-${product.color}`}>
                    <span className="product-tag">{product.tag}</span>
                    <span
                      className="art-sparkle art-sparkle-one"
                      aria-hidden="true"
                    >
                      ✳
                    </span>
                    <span
                      className="art-sparkle art-sparkle-two"
                      aria-hidden="true"
                    >
                      ✦
                    </span>
                    <span className="product-emoji" aria-hidden="true">
                      {product.emoji}
                    </span>
                  </div>

                  <div className="product-info">
                    <div className="product-title-row">
                      <h3>{product.name}</h3>
                      <span className="product-price">
                        {money.format(product.price)}
                      </span>
                    </div>
                    <p className="product-description">{product.description}</p>
                    <button
                      className="add-button"
                      type="button"
                      onClick={() => addToCart(product)}
                      aria-label={`Add ${product.name} to your bag`}
                    >
                      <span aria-hidden="true">＋</span> Add to bag
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="no-results">
              <span aria-hidden="true">🔎</span>
              <h3>No lovely finds just yet.</h3>
              <p>Try another search or browse all of our good things.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setActiveCategory("Everything");
                }}
              >
                Show me everything
              </button>
            </div>
          )}
        </section>

        <section className="story-banner" id="our-story">
          <span className="story-sparkle" aria-hidden="true">
            ✳
          </span>
          <div>
            <p className="eyebrow">A SMALL NOTE FROM US</p>
            <h2>Everyday things should feel a little extraordinary.</h2>
          </div>
          <p className="story-copy">
            We pick useful, joyful things made to be used, loved, and lived
            with. Nothing complicated. Just good stuff.
          </p>
        </section>
      </main>

      <footer className="site-footer">
        <a className="wordmark footer-wordmark" href="#top">
          <span className="wordmark-icon" aria-hidden="true">
            g
          </span>
          good things<span className="wordmark-period">.</span>
        </a>
        <p>Made for the little things that make your day.</p>
        <span>© 2024 Good Things Co.</span>
      </footer>

      {cartOpen && (
        <div
          className="cart-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCartOpen(false);
          }}
        >
          <aside
            className="cart-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
          >
            <div className="cart-header">
              <div>
                <p className="eyebrow">THE GOOD STUFF, ALL TOGETHER</p>
                <h2 id="cart-title">
                  Your bag <span>({cartCount})</span>
                </h2>
              </div>
              <button
                className="close-cart"
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close shopping bag"
              >
                ×
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="empty-cart">
                <span className="empty-cart-icon" aria-hidden="true">
                  🛍️
                </span>
                <h3>Your bag is taking a little break.</h3>
                <p>Fill it with something lovely from our collection.</p>
                <button
                  className="checkout-button"
                  type="button"
                  onClick={() => setCartOpen(false)}
                >
                  Find something lovely
                </button>
              </div>
            ) : (
              <>
                <div className="shipping-note">
                  {amountUntilFreeShipping > 0 ? (
                    <>
                      You’re{" "}
                      <strong>{money.format(amountUntilFreeShipping)}</strong>{" "}
                      away from free shipping
                      <div
                        className="shipping-progress"
                        aria-label={`${Math.min(
                          Math.round((subtotal / 75) * 100),
                          100,
                        )}% toward free shipping`}
                      >
                        <span
                          style={{
                            width: `${Math.min((subtotal / 75) * 100, 100)}%`,
                          }}
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      You unlocked <strong>free shipping</strong> ✨
                    </>
                  )}
                </div>

                <div className="cart-items">
                  {cart.map((item) => {
                    const product = products.find(
                      (entry) => entry.id === item.id,
                    );

                    if (!product) return null;

                    return (
                      <div className="cart-item" key={item.id}>
                        <div
                          className={`cart-item-art art-${product.color}`}
                          aria-hidden="true"
                        >
                          <span>{product.emoji}</span>
                        </div>

                        <div className="cart-item-details">
                          <h3>{product.name}</h3>
                          <p>{money.format(product.price)}</p>
                          <div
                            className="quantity-control"
                            aria-label={`Quantity of ${product.name}`}
                          >
                            <button
                              type="button"
                              onClick={() => changeQuantity(item.id, -1)}
                              aria-label={`Decrease ${product.name} quantity`}
                            >
                              −
                            </button>
                            <span aria-live="polite">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => changeQuantity(item.id, 1)}
                              aria-label={`Increase ${product.name} quantity`}
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="cart-item-end">
                          <strong>
                            {money.format(product.price * item.quantity)}
                          </strong>
                          <button
                            className="remove-item"
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            aria-label={`Remove ${product.name} from bag`}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="cart-summary">
                  <div className="summary-row">
                    <span>Subtotal</span>
                    <span>{money.format(subtotal)}</span>
                  </div>
                  <div className="summary-row">
                    <span>Shipping</span>
                    <span>{shipping === 0 ? "Free" : money.format(shipping)}</span>
                  </div>
                  <div className="summary-row summary-total">
                    <span>Total</span>
                    <span>{money.format(total)}</span>
                  </div>
                  <button
                    className="checkout-button"
                    type="button"
                    onClick={checkout}
                  >
                    Continue to checkout <span aria-hidden="true">→</span>
                  </button>
                  <p className="checkout-footnote">
                    A good choice, if we do say so ourselves.
                  </p>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span aria-hidden="true">✓</span>
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
