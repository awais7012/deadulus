import React, { useState } from 'react';
import { projects, services, categories } from './data';

class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p>Something went wrong. We are looking into it, please try again later.</p>
    ) : (
      this.props.children
    );
  }
}

function Main() {
  const [filter, setFilter] = useState('All');
  const [menuOpen, setMenuOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(false);

  const visible = filter === 'All' ? projects : projects.filter((p) => p.category === filter);

  const validate = (values) => {
    const next = {};
    if (!values.name.trim()) next.name = 'Please enter your name.';
    if (!values.email.trim()) next.email = 'Please enter your email.';
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)) next.email = 'Please enter a valid email address.';
    if (!values.message.trim()) next.message = 'Please tell me a little about your project.';
    return next;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const handleBlur = (e) => {
    const { name } = e.target;
    const fieldErrors = validate(form);
    setErrors((prev) => ({ ...prev, [name]: fieldErrors[name] }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const next = validate(form);
    setErrors(next);
    if (Object.keys(next).length === 0) {
      setSent(true);
      setForm({ name: '', email: '', message: '' });
    }
  };

  const scrollTo = (id) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="page">
      <header className="site-header">
        <div className="container header-inner">
          <a className="brand" href="#top" onClick={(e) => { e.preventDefault(); scrollTo('top'); }}>
            Sara Malik
          </a>
          <button
            type="button"
            className="menu-btn"
            aria-expanded={menuOpen}
            aria-label="Toggle navigation"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? '✕' : '☰'}
          </button>
          <nav className={`nav ${menuOpen ? 'open' : ''}`}>
            <button type="button" onClick={() => scrollTo('about')}>About</button>
            <button type="button" onClick={() => scrollTo('gallery')}>Gallery</button>
            <button type="button" onClick={() => scrollTo('services')}>Services</button>
            <button type="button" onClick={() => scrollTo('contact')}>Contact</button>
          </nav>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="container hero-inner">
            <p className="eyebrow">Freelance Photographer</p>
            <h1>Sara Malik</h1>
            <p className="lead">
              I capture honest, warm photographs of the people and places that matter to you —
              from weddings at golden hour to quiet portraits in natural light.
            </p>
            <div className="hero-actions">
              <button type="button" className="btn primary" onClick={() => scrollTo('gallery')}>
                View my work
              </button>
              <button type="button" className="btn secondary" onClick={() => scrollTo('contact')}>
                Get in touch
              </button>
            </div>
          </div>
        </section>

        <section id="about" className="section">
          <div className="container">
            <h2>About</h2>
            <p>
              I'm Sara, a freelance photographer based in the city and travelling wherever the light is good.
              For the past eight years I've worked with couples, families and small businesses to tell their
              stories through photographs that feel natural rather than posed.
            </p>
            <p>
              My approach is calm and unhurried. I look for the small in-between moments — a laugh, a glance,
              the way the light falls across a room — and I edit each gallery by hand so the final set feels
              like the day you remember.
            </p>
          </div>
        </section>

        <section id="gallery" className="section">
          <div className="container">
            <h2>Gallery</h2>
            <p className="section-lead">A selection of recent work. Filter by category to see more.</p>
            <div className="filters" role="group" aria-label="Filter projects by category">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`chip ${filter === c ? 'active' : ''}`}
                  aria-pressed={filter === c}
                  onClick={() => setFilter(c)}
                >
                  {c}
                </button>
              ))}
            </div>
            {visible.length === 0 ? (
              <p>Nothing here yet.</p>
            ) : (
              <div className="grid">
                {visible.map((p) => (
                  <article className="card" key={p.id}>
                    <div className="card-visual" style={{ background: p.gradient }} aria-hidden="true">
                      <span className="card-emoji">{p.emoji}</span>
                    </div>
                    <div className="card-body">
                      <h3>{p.title}</h3>
                      <p className="muted">{p.description}</p>
                      <ul className="tags">
                        {p.tags.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                      <button type="button" className="btn secondary small" onClick={() => scrollTo('contact')}>
                        Enquire about this
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <section id="services" className="section">
          <div className="container">
            <h2>Services</h2>
            <p className="section-lead">Every package includes a pre-shoot chat, hand-edited images and a private online gallery.</p>
            <div className="grid">
              {services.map((s) => (
                <article className="card service" key={s.id}>
                  <h3>{s.name}</h3>
                  <p className="muted">{s.detail}</p>
                  <p className="price">{s.price}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" className="section">
          <div className="container">
            <h2>Contact</h2>
            <p className="section-lead">Tell me about your project and I'll reply within two working days.</p>
            <div className="contact-layout">
              <div className="contact-info">
                <p>
                  Email: <a href="mailto:hello@saramalik.photo">hello@saramalik.photo</a>
                </p>
                <p>
                  Instagram: <a href="https://instagram.com" target="_blank" rel="noreferrer">@saramalik.photo</a>
                </p>
                <p>
                  Based in the city, available for travel worldwide.
                </p>
              </div>
              <div className="contact-form-wrap">
                {sent ? (
                  <div className="success" role="status">
                    <p>Thanks, your message has been sent. I'll be in touch soon.</p>
                    <button type="button" className="btn secondary small" onClick={() => setSent(false)}>
                      Send another message
                    </button>
                  </div>
                ) : (
                  <form className="form" onSubmit={handleSubmit} noValidate>
                    <div className="field">
                      <label htmlFor="name">Name</label>
                      <input
                        id="name"
                        name="name"
                        type="text"
                        value={form.name}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        aria-invalid={Boolean(errors.name)}
                      />
                      {errors.name && <p className="error" role="alert">{errors.name}</p>}
                    </div>
                    <div className="field">
                      <label htmlFor="email">Email</label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        value={form.email}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        aria-invalid={Boolean(errors.email)}
                      />
                      {errors.email && <p className="error" role="alert">{errors.email}</p>}
                    </div>
                    <div className="field">
                      <label htmlFor="message">Message</label>
                      <textarea
                        id="message"
                        name="message"
                        rows="5"
                        value={form.message}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        aria-invalid={Boolean(errors.message)}
                      />
                      {errors.message && <p className="error" role="alert">{errors.message}</p>}
                    </div>
                    <button type="submit" className="btn primary">Send message</button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <p>© {new Date().getFullYear()} Sara Malik Photography</p>
          <p className="muted">Made with care in the studio.</p>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <Main />
    </ErrorBoundary>
  );
}
