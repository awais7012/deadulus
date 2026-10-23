import { useMemo, useState } from "react";
import "./App.css";

const PRODUCTS = [
  {
    id: "mug",
    name: "Sunday Ceramic Mug",
    category: "Home",
    price: 24,
    emoji: "☕",
    color: "peach",
    detail: "Hand-finished stoneware",
    label: "Bestseller",
  },
  {
    id: "journal",
    name: "The Everyday Journal",
    category: "Accessories",
    price: 18,
    emoji: "📔",
    color: "lavender",
    detail: "A little space to think",
    label: "New",
  },
  {
    id: "lamp",
    name: "Glow Table Lamp",
    category: "Home",
    price: 68,
    emoji: "💡",
    color: "butter",
    detail: "A softer kind of light",
    label: "",
  },
  {
    id: "headphones",
    name: "Cloud Nine Headphones",
    category: "Tech",
    price: 89,
    emoji: "🎧",
    color: "blue",
    detail: "Your own little soundscape",
    label: "Popular",
  },
  {
    id: "tote",
    name: "Market Day Tote",
    category: "Accessories",
    price: 32,
    emoji: "👜",
    color: "sage",
    detail: "Room for the good stuff",
    label: "",
  },
  {
    id: "bottle",
    name: "Daily Ritual Bottle",
    category: "Accessories",
    price: 28,
    emoji: "🧴",
    color: "pink",
    detail: "Hydration, made lovely",
    label: "",
  },
  {
    id: "plant",
    name: "Little Leaf Planter",
    category: "Home",
    price: 36,
    emoji: "🪴",
    color: "mint",
    detail: "A happy home for green things",
    label: "Almost gone",
  },
  {
    id: "speaker",
    name: "Pocket Radio Speaker",
    category: "Tech",
    price: 54,
    emoji: "📻",
    color: "coral",
    detail: "Big sound, small package",
    label: "",
  },
];

const CATEGORIES = ["All finds", "Home", "Tech", "Accessories"];

function CartIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="cart-icon"
    >
      <path
        d="M3.5 4.5h2l2.1 10.1a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 1.9-1.4l1.3-6.3H6.4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="20" r="1.2" fill="currentColor" />
      <circle cx="17" cy="20" r="1.2" fill="currentColor" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="search-icon"
    >
      <circle
        cx="10.8"
        cy="10.8"
        r="6.3"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="m15.5 15.5 4 4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function App() {
  const [cart, setCart] = useState({});
  const [category, setCategory] = useState("All finds");
  const [search, setSearch] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [orderPlaced, setOrderPlaced] = useState(false);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return PRODUCTS.filter((product) => {
      const matchesCategory =
        category === "All finds" || product.category === category;
      const matchesSearch =
        !query ||
        product.name.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query) ||
        product.detail.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [category, search]);

  const cartItems = Object.entries(cart)
    .map(([id, quantity]) => {
      const product = PRODUCTS.find((item) => item.id === id);
      return product ? { ...product, quantity } : null;
    })
    .filter(Boolean);

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const total = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  function addToCart(product) {
    setCart((current) => ({
      ...current,
      [product.id]: (current[product.id] || 0) + 1,
    }));
    setNotice(`${product.name} added to your bag.`);
    setOrderPlaced(false);
  }

  function increaseQuantity(id) {
    setCart((current) => ({
      ...current,
      [id]: (current[id] || 0) + 1,
    }));
  }

  function decreaseQuantity(id) {
    setCart((current) => {
      const next = { ...current };
      if (next[id] <= 1) {
        delete next[id];
      } else {
        next[id] -= 1;
      }
      return next;
    });
  }

  function removeItem(id) {
    setCart((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function placeOrder() {
    setCart({});
    setOrderPlaced(true);
    setNotice("Your order is confirmed. Thanks for shopping with us!");
  }

  const formatPrice = (price) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(price);

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#" aria-label="Good Things home">
          <span className="brand-mark" aria-hidden="true">
            g
          </span>
          <span>good things</span>
        </a>

        <nav className="header-nav" aria-label="Main navigation">
          <a href="#shop">Shop</a>
          <a href="#our-story">Our story</a>
        </nav>

        <button
          type="button"
          className="header-cart"
          onClick={() => setCartOpen(true)}
          aria-label={`Open shopping bag, ${cartCount} ${
            cartCount === 1 ? "item" : "items"
          }`}
        >
          <CartIcon />
          <span className="header-cart-label">Your bag</span>
          <span className="cart-count">{cartCount}</span>
        </button>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="eyebrow-dot" />
              LITTLE JOYS, THOUGHTFULLY FOUND
            </span>
            <h1 id="hero-title">
              Good things
              <br />
              for <span>every day.</span>
            </h1>
            <p>
              Thoughtful little picks for slower mornings, brighter desks, and
              all the lovely in-betweens.
            </p>
            <a className="hero-link" href="#shop">
              Find your next favorite <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="hero-art" aria-label="A cheerful collection of everyday objects">
            <span className="hero-sparkle sparkle-one" aria-hidden="true">
              ✳
            </span>
            <span className="hero-sparkle sparkle-two" aria-hidden="true">
              ✦
            </span>
            <div className="hero-sun" />
            <div className="hero-object hero-object-mug" aria-hidden="true">
              ☕
            </div>
            <div className="hero-object hero-object-plant" aria-hidden="true">
              🪴
            </div>
            <div className="hero-object hero-object-book" aria-hidden="true">
              📔
            </div>
            <span className="hero-art-note">made for your everyday</span>
          </div>
          <div className="hero-bottom-note">
            <span>Small-batch favorites</span>
            <span aria-hidden="true">✳</span>
            <span>Free shipping over $60</span>
            <span aria-hidden="true">✳</span>
            <span>A little joy in every box</span>
          </div>
        </section>

        <section className="shop-section" id="shop" aria-labelledby="shop-title">
          <div className="shop-heading">
            <div>
              <span className="section-kicker">THE GOOD STUFF</span>
              <h2 id="shop-title">A few things we love</h2>
              <p className="shop-subtitle">
                Useful, lovely, and just a little bit special.
              </p>
            </div>
            <label className="search-box">
              <SearchIcon />
              <span className="visually-hidden">Search products</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Find something..."
              />
            </label>
          </div>

          <div className="shop-toolbar">
            <div className="category-list" aria-label="Filter products by category">
              {CATEGORIES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`category-button ${
                    category === item ? "active" : ""
                  }`}
                  onClick={() => setCategory(item)}
                  aria-pressed={category === item}
                >
                  {item}
                </button>
              ))}
            </div>
            <span className="result-count">
              {filteredProducts.length} lovely finds
            </span>
          </div>

          {filteredProducts.length > 0 ? (
            <div className="product-grid">
              {filteredProducts.map((product) => (
                <article className="product-card" key={product.id}>
                  <div className={`product-art ${product.color}`}>
                    {product.label && (
                      <span className="product-label">{product.label}</span>
                    )}
                    <span className="product-emoji" aria-hidden="true">
                      {product.emoji}
                    </span>
                    <span className="art-caption" aria-hidden="true">
                      good things / no. {String(PRODUCTS.indexOf(product) + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div className="product-info">
                    <div className="product-title-row">
                      <h3>{product.name}</h3>
                      <span className="product-price">
                        {formatPrice(product.price)}
                      </span>
                    </div>
                    <p>{product.detail}</p>
                    <button
                      type="button"
                      className="add-button"
                      onClick={() => addToCart(product)}
                    >
                      <span>Add to bag</span>
                      <span aria-hidden="true">+</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="no-results">
              <span aria-hidden="true">🌱</span>
              <h3>No little finds just yet</h3>
              <p>Try another search or choose a different category.</p>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setSearch("");
                  setCategory("All finds");
                }}
              >
                Show everything
              </button>
            </div>
          )}
        </section>

        <section className="story-strip" id="our-story">
          <span className="story-icon" aria-hidden="true">
            ✳
          </span>
          <div>
            <h2>A little more lovely, a little less ordinary.</h2>
            <p>
              We look for the everyday things that make ordinary moments feel
              like yours.
            </p>
          </div>
          <span className="story-signoff">With care, good things</span>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#">
          <span className="brand-mark" aria-hidden="true">
            g
          </span>
          <span>good things</span>
        </a>
        <span>Thoughtful finds for everyday life.</span>
        <span>© 2024 Good Things Studio</span>
      </footer>

      {cartOpen && (
        <button
          type="button"
          className="cart-backdrop"
          aria-label="Close shopping bag"
          onClick={() => setCartOpen(false)}
        />
      )}

      <aside
        className={`cart-panel ${cartOpen ? "is-open" : ""}`}
        aria-label="Shopping bag"
        aria-live="polite"
      >
        <div className="cart-heading">
          <div>
            <span className="section-kicker">YOUR LITTLE FINDS</span>
            <h2>Your bag <span>({cartCount})</span></h2>
          </div>
          <button
            type="button"
            className="close-cart"
            onClick={() => setCartOpen(false)}
            aria-label="Close shopping bag"
          >
            ×
          </button>
        </div>

        {orderPlaced ? (
          <div className="cart-empty order-success">
            <span className="empty-illustration" aria-hidden="true">
              ✨
            </span>
            <h3>That’s a wrap!</h3>
            <p>Your order is confirmed. We hope it brings a little joy.</p>
            <button
              type="button"
              className="continue-shopping"
              onClick={() => {
                setOrderPlaced(false);
                setCartOpen(false);
              }}
            >
              Keep browsing
            </button>
          </div>
        ) : cartItems.length === 0 ? (
          <div className="cart-empty">
            <span className="empty-illustration" aria-hidden="true">
              🛍️
            </span>
            <h3>Your bag is taking a nap</h3>
            <p>Add something lovely and it’ll show up here.</p>
            <button
              type="button"
              className="continue-shopping"
              onClick={() => setCartOpen(false)}
            >
              Explore the finds
            </button>
          </div>
        ) : (
          <>
            <p className="cart-note">
              Nice picks. Your everyday is about to get a little brighter.
            </p>
            <div className="cart-items">
              {cartItems.map((item) => (
                <div className="cart-item" key={item.id}>
                  <div
                    className={`cart-item-art ${item.color}`}
                    aria-hidden="true"
                  >
                    <span>{item.emoji}</span>
                  </div>
                  <div className="cart-item-details">
                    <div className="cart-item-top">
                      <div>
                        <h3>{item.name}</h3>
                        <span className="cart-item-price">
                          {formatPrice(item.price)}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="remove-item"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name} from your bag`}
                      >
                        Remove
                      </button>
                    </div>
                    <div className="quantity-control">
                      <button
                        type="button"
                        onClick={() => decreaseQuantity(item.id)}
                        aria-label={`Decrease ${item.name} quantity`}
                      >
                        −
                      </button>
                      <span aria-label={`Quantity: ${item.quantity}`}>
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => increaseQuantity(item.id)}
                        aria-label={`Increase ${item.name} quantity`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="cart-summary">
              <div className="subtotal-row">
                <span>Subtotal</span>
                <span>{formatPrice(total)}</span>
              </div>
              <p>Shipping and taxes calculated at checkout.</p>
              <div className="total-row">
                <span>Total</span>
                <strong>{formatPrice(total)}</strong>
              </div>
              <button
                type="button"
                className="checkout-button"
                onClick={placeOrder}
              >
                <span>Checkout</span>
                <span>{formatPrice(total)}</span>
              </button>
              <span className="secure-note">
                <span aria-hidden="true">♡</span> A little joy, packed with care
              </span>
            </div>
          </>
        )}
      </aside>

      <span className="visually-hidden" role="status">
        {notice}
      </span>
    </div>
  );
}

export default App;
