export default function About() {
  return (
    <section className="section" id="about">
      <div className="container">
        <div className="about-grid">
          <div className="about-portrait" aria-hidden="true">
            📷
          </div>
          <div>
            <span className="eyebrow">About</span>
            <h2>Stories told in light and shadow</h2>
            <p>
              I'm Sara, a freelance photographer based between Lahore and
              London. For the past eight years I've been chasing natural light,
              quiet in-between moments, and the small details that make a story
              feel like yours.
            </p>
            <p>
              My work spans editorial portraits, intimate weddings, travel
              features, and brand campaigns for small studios and independent
              makers. I shoot digital and 35mm film, and I love a slow,
              unhurried process that lets people relax in front of the camera.
            </p>
            <div className="about-stats">
              <div className="stat">
                <strong>8+</strong>
                <span>Years shooting</span>
              </div>
              <div className="stat">
                <strong>240+</strong>
                <span>Projects delivered</span>
              </div>
              <div className="stat">
                <strong>14</strong>
                <span>Countries visited</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
