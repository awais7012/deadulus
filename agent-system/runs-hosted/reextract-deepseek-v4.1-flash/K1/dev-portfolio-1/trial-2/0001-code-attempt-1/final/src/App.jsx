import React, { useState } from 'react';
import { projects, services, skills, timeline } from './data';

class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <p className="container">Something went wrong. We are looking into it, please try again later.</p>
      : this.props.children;
  }
}

const money = (n) => '$' + Number(n ?? 0).toFixed(2);

const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function Main() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [filter, setFilter] = useState('All');
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(false);

  const categories = ['All', ...Array.from(new Set(projects.map((p) => p.category)))];
  const visible = filter === 'All' ? projects : projects.filter((p) => p.category === filter);

  const validate = (values) => {
    const next = {};
    if (!values.name.trim()) next.name = 'Please enter your name.';
    if (!values.email.trim()) next.email = 'Please enter your email address.';
    else if (!emailPattern.test(values.email.trim())) next.email = 'Please enter a valid email address.';
    if (!values.message.trim()) next.message = 'Please tell me a little about the shoot.';
    else if (values.message.trim().length < 10) next.message = 'Please write at least 10 characters.';
    return next;
  };

  const change = (field) => (e) => {
    const values = { ...form, [field]: e.target.value };
    setForm(values);
    if (errors[field]) setErrors(validate(values));
  };

  const blur = (field) => () => setErrors(validate(form));

  const submit = (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length === 0) {
      setSent(true);
      setForm({ name: '', email: '', message: '' });
    }
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <a className="brand" href="#top" onClick={closeMenu}>Sara Malik</a>
          <button
            type="button"
            className="menu-btn"
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
          <nav id="main-nav" className={menuOpen ? 'nav open' : 'nav'}>
            <a href="#about" onClick={closeMenu}>About</a>
            <a href="#work" onClick={closeMenu}>Work</a>
            <a href="#services" onClick={closeMenu}>Services</a>
            <a href="#skills" onClick={closeMenu}>Skills</a>
            <a href="#journey" onClick={closeMenu}>Journey</a>
            <a href="#contact" onClick={closeMenu}>Contact</a>
          </nav>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="container hero-inner">
            <p className="eyebrow">Freelance photographer · Available for bookings</p>
            <h1>Sara Malik</h1>
            <p className="lead">
              I photograph people, places and small businesses in honest, unhurried light —
              and hand you a gallery you actually want to print.
            </p>
            <div className="actions">
              <a className="btn primary" href="#contact">Book a shoot</a>
              <a className="btn secondary" href="#work">See the work</a>
            </div>
            <div className="hero-visual" aria-hidden="true">
              <span>🌤️</span>
            </div>
          </div>
        </section>

        <section id="about" className="section">
          <div className="container">
            <h2>About</h2>
            <p>
              I have been photographing full time since 2019, working from a small studio and
              a lot of very early mornings outdoors. Most of my clients come to me for portraits,
              weddings and product work, and most of them stay for years.
            </p>
            <p>
              My approach is simple: plan properly, then stay out of the way. I shoot digital for
              speed and 35mm film when the light deserves it, and every gallery is colour graded
              by hand rather than by preset.
            </p>
            <ul className="facts">
              <li><strong>Based in</strong> Bristol, working across the UK</li>
              <li><strong>Typical turnaround</strong> 10 working days</li>
              <li><strong>Deliverables</strong> Online gallery plus print-ready files</li>
            </ul>
          </div>
        </section>

        <section id="work" className="section alt">
          <div className="container">
            <h2>Selected work</h2>
            <p className="muted">Filter the gallery by category.</p>
            <div className="filters" role="group" aria-label="Filter projects by category">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={c === filter ? 'chip active' : 'chip'}
                  aria-pressed={c === filter}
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
                    <div className="thumb" aria-hidden="true">{p.emoji}</div>
                    <h3>{p.title}</h3>
                    <p className="muted small">{p.blurb}</p>
                    <ul className="tags">
                      {p.tags.map((t) => <li key={t}>{t}</li>)}
                    </ul>
                    <a className="btn secondary small-btn" href="#contact">Enquire about this</a>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <section id="services" className="section">
          <div className="container">
            <h2>Services</h2>
            <div className="grid">
              {services.map((s) => (
                <article className="card" key={s.id}>
                  <h3>{s.name}</h3>
                  <p className="price">{money(s.price)} <span className="muted small">{s.unit}</span></p>
                  <p className="muted small">{s.detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="skills" className="section alt">
          <div className="container">
            <h2>Skills &amp; kit</h2>
            <ul className="chips">
              {skills.map((s) => <li className="chip static" key={s}>{s}</li>)}
            </ul>
          </div>
        </section>

        <section id="journey" className="section">
          <div className="container">
            <h2>Journey</h2>
            <ol className="timeline">
              {timeline.map((t) => (
                <li key={t.id}>
                  <span className="year">{t.year}</span>
                  <div>
                    <h3>{t.title}</h3>
                    <p className="muted small">{t.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="contact" className="section alt">
          <div className="container contact-grid">
            <div>
              <h2>Contact</h2>
              <p>Tell me the date, the place and roughly what you have in mind. I reply within two working days.</p>
              <ul className="contact-list">
                <li><a href="mailto:hello@saramalik.photo">hello@saramalik.photo</a></li>
                <li><a href="tel:+441179000000">+44 117 900 0000</a></li>
                <li><a href="https://instagram.com" rel="noreferrer">Instagram</a></li>
                <li><a href="https://vimeo.com" rel="noreferrer">Vimeo</a></li>
              </ul>
            </div>
            <div className="card form-card">
              {sent ? (
                <div className="success" role="status">
                  <h3>Thanks — your message is on its way.</h3>
                  <p className="muted small">I will get back to you at the email address you gave.</p>
                  <button type="button" className="btn secondary" onClick={() => setSent(false)}>Send another message</button>
                </div>
              ) : (
                <form onSubmit={submit} noValidate>
                  <div className="field">
                    <label htmlFor="name">Name <span className="req">*</span></label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      value={form.name}
                      onChange={change('name')}
                      onBlur={blur('name')}
                      aria-invalid={Boolean(errors.name)}
                    />
                    {errors.name && <p className="error" role="alert">{errors.name}</p>}
                  </div>
                  <div className="field">
                    <label htmlFor="email">Email <span className="req">*</span></label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      value={form.email}
                      onChange={change('email')}
                      onBlur={blur('email')}
                      aria-invalid={Boolean(errors.email)}
                    />
                    {errors.email && <p className="error" role="alert">{errors.email}</p>}
                  </div>
                  <div className="field">
                    <label htmlFor="message">Message <span className="req">*</span></label>
                    <textarea
                      id="message"
                      name="message"
                      rows="5"
                      value={form.message}
                      onChange={change('message')}
                      onBlur={blur('message')}
                      aria-invalid={Boolean(errors.message)}
                    />
                    {errors.message && <p className="error" role="alert">{errors.message}</p>}
                  </div>
                  <button type="submit" className="btn primary">Send message</button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <p className="muted small">© {new Date().getFullYear()} Sara Malik Photography, Bristol.</p>
          <p className="muted small"><a href="#top">Back to top</a></p>
        </div>
      </footer>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <Main />
    </ErrorBoundary>
  );
}
