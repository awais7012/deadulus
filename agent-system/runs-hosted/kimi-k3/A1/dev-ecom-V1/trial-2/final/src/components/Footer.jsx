export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-content">
          <div className="footer-brand">
            <span className="logo-icon">☕</span>
            <span className="logo-text">Roast & Brew</span>
          </div>
          <p className="footer-tagline">
            Crafting exceptional coffee experiences since 2015
          </p>
          <div className="footer-info">
            <p>123 Coffee Lane, Portland, OR</p>
            <p>hello@roastandbrew.com</p>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; {new Date().getFullYear()} Roast & Brew. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
