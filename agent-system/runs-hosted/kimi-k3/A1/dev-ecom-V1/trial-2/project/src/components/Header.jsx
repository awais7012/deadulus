export default function Header({ cartCount, onCartClick }) {
  return (
    <header className="header">
      <div className="container header-content">
        <a href="#" className="logo">
          <span className="logo-icon">☕</span>
          <span className="logo-text">Roast & Brew</span>
        </a>
        <button
          className="cart-button"
          onClick={onCartClick}
          aria-label={`Open cart, ${cartCount} items`}
        >
          <span className="cart-icon">🛒</span>
          {cartCount > 0 && (
            <span className="cart-badge">{cartCount}</span>
          )}
        </button>
      </div>
    </header>
  );
}
