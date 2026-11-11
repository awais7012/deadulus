export default function Header({ cartCount, onCartToggle }) {
  return (
    <header className="header">
      <div className="container header-inner">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">☕</span>
          <span>Roast &amp; Co.</span>
        </div>
        <button
          type="button"
          className="cart-toggle"
          onClick={onCartToggle}
          aria-label={`Open cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
        >
          <span aria-hidden="true">🛒</span>
          Cart
          <span className="cart-count">{cartCount}</span>
        </button>
      </div>
    </header>
  );
}
