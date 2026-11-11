export default function Hero() {
  return (
    <section className="hero" id="top">
      <div className="container hero-inner">
        <span className="eyebrow">Freelance Photographer</span>
        <h1>
          Sara Malik
          <br />
          <em>captures the in-between.</em>
        </h1>
        <p className="tagline">
          Portraits, weddings, and travel stories told with warm light and quiet
          honesty. Available for commissions worldwide.
        </p>
        <div className="hero-actions">
          <a href="#work" className="btn btn-primary">
            View Portfolio
          </a>
          <a href="#contact" className="btn btn-ghost">
            Book a Session
          </a>
        </div>
      </div>
    </section>
  );
}
