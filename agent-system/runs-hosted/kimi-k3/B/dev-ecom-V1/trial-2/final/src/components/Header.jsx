export default function Header({ cartCount, onCartClick }) {
  return (
    <header className="header">
      <div className="header-inner">
        <a className="logo" href="#" onClick={(e) => e.preventDefault()}>
          <span className="logo-icon">☕</span>
          <span className="logo-text">
            Roast <em>&amp;</em> Ritual
          </span>
        </a>

        <nav className="nav">
          <a href="#" onClick={(e) => e.preventDefault()}>Shop</a>
          <a href="#" onClick={(e) => e.preventDefault()}>Subscriptions</a>
          <a href="#" onClick={(e) => e.preventDefault()}>Our Story</a>
        </nav>

        <button className="cart-button" onClick={onCartClick} aria-label="Open cart">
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
          <span className="cart-button-label">Cart</span>
          {cartCount > 0 && (
            <span key={cartCount} className="cart-badge">
              {cartCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
