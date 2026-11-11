export default function Hero() {
  return (
    <section className="hero" id="top">
      <div className="container hero-inner">
        <span className="eyebrow">Freelance Photographer</span>
        <h1>
          Sara <em>Malik</em>
        </h1>
        <p className="tagline">
          I capture honest, cinematic moments — portraits, weddings, and brand
          stories told with light, patience, and a little bit of magic.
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
