export default function About() {
  return (
    <section className="section" id="about">
      <div className="container">
        <div className="section-head">
          <h2>About</h2>
          <p>A little context behind the lens.</p>
        </div>
        <div className="about-grid">
          <div>
            <p>
              I'm Sara Malik, a freelance photographer based between Lahore and
              Lisbon. For the past nine years I've been documenting people in
              the moments they forget to perform — the laugh mid-sentence, the
              glance before a vow, the stillness of a new city at dawn.
            </p>
            <p>
              My work leans on natural light, muted palettes, and patience. I
              shoot on a mix of digital and 35mm film, and I edit with a light
              hand so the images still feel like the day they were taken.
            </p>
            <p>
              When I'm not on assignment, I run small workshops on documentary
              storytelling and contribute to a handful of independent travel
              publications.
            </p>
          </div>
          <div className="about-stats">
            <div className="stat">
              <strong>9+</strong>
              <span>Years shooting professionally</span>
            </div>
            <div className="stat">
              <strong>240+</strong>
              <span>Weddings &amp; portrait sessions</span>
            </div>
            <div className="stat">
              <strong>18</strong>
              <span>Countries photographed in</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
