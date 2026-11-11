import { useEffect, useMemo, useRef, useState } from 'react';

const NAV_ITEMS = [
  { id: 'about', label: 'About' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'services', label: 'Services' },
  { id: 'contact', label: 'Contact' },
];

const PROJECTS = [
  {
    id: 'p1',
    title: 'Golden Hour Portraits',
    category: 'Portrait',
    description: 'Natural-light portrait series shot across three evenings in the old town.',
    tags: ['Portrait', 'Natural light'],
    emoji: '🌅',
    gradient: 'linear-gradient(150deg, #E8B27A 0%, #B87333 60%, #6B3E1B 100%)',
  },
  {
    id: 'p2',
    title: 'Market Mornings',
    category: 'Editorial',
    description: 'Documentary set for a food magazine covering a weekend street market.',
    tags: ['Editorial', 'Documentary'],
    emoji: '🥕',
    gradient: 'linear-gradient(150deg, #D9A05B 0%, #A0522D 60%, #5C2E12 100%)',
  },
  {
    id: 'p3',
    title: 'Coastline Diaries',
    category: 'Travel',
    description: 'A slow travel story along the northern coast, from dawn to dusk.',
    tags: ['Travel', 'Landscape'],
    emoji: '🌊',
    gradient: 'linear-gradient(150deg, #7FB6C9 0%, #3E7C8C 60%, #1F3F49 100%)',
  },
  {
    id: 'p4',
    title: 'Studio Branding Set',
    category: 'Commercial',
    description: 'Product and lifestyle imagery for a small-batch ceramics studio.',
    tags: ['Commercial', 'Product'],
    emoji: '🏺',
    gradient: 'linear-gradient(150deg, #D8C3A5 0%, #A67C52 60%, #5E4128 100%)',
  },
  {
    id: 'p5',
    title: 'Wedding in the Orchard',
    category: 'Wedding',
    description: 'An intimate outdoor ceremony documented from prep to last dance.',
    tags: ['Wedding', 'Event'],
    emoji: '💍',
    gradient: 'linear-gradient(150deg, #E9C6B0 0%, #C98B6B 60%, #7A4A34 100%)',
  },
  {
    id: 'p6',
    title: 'City After Rain',
    category: 'Travel',
    description: 'Reflections and neon on a wet evening walk through the old quarter.',
    tags: ['Travel', 'Street'],
    emoji: '🌧️',
    gradient: 'linear-gradient(150deg, #9AA7B8 0%, #55657A 60%, #2A3340 100%)',
  },
  {
    id: 'p7',
    title: 'Family at Home',
    category: 'Portrait',
    description: 'In-home lifestyle session capturing a quiet Sunday morning.',
    tags: ['Portrait', 'Lifestyle'],
    emoji: '🏡',
    gradient: 'linear-gradient(150deg, #E7C9A9 0%, #B98A5E 60%, #6E4A2C 100%)',
  },
  {
    id: 'p8',
    title: 'Autumn Editorial',
    category: 'Editorial',
    description: 'Fashion-forward editorial spread styled around warm autumn tones.',
    tags: ['Editorial', 'Fashion'],
    emoji: '🍂',
    gradient: 'linear-gradient(150deg, #E0A458 0%, #B5651D 60%, #6B3A10 100%)',
  },
];

const SERVICES = [
  {
    id: 's1',
    icon: '📸',
    title: 'Portrait Sessions',
    description:
      'Relaxed one-to-one or family sessions, on location or in studio. Includes a curated online gallery.',
    price: 'From $280',
  },
  {
    id: 's2',
    icon: '📰',
    title: 'Editorial & Brand',
    description:
      'Story-led imagery for magazines, small brands and product launches, with art direction support.',
    price: 'From $650 / day',
  },
  {
    id: 's3',
    icon: '💍',
    title: 'Weddings & Events',
    description:
      'Full-day documentary coverage with a second shooter available. Sneak peek within 48 hours.',
    price: 'From $1,900',
  },
  {
    id: 's4',
    icon: '✈️',
    title: 'Travel Commissions',
    description:
      'Destination assignments and tourism features. Travel and accommodation quoted separately.',
    price: 'On request',
  },
];

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('about');
  const [activeFilter, setActiveFilter] = useState('All');

  const categories = useMemo(() => {
    const set = new Set(PROJECTS.map((p) => p.category));
    return ['All', ...Array.from(set)];
  }, []);

  const visibleProjects = useMemo(() => {
    if (activeFilter === 'All') return PROJECTS;
    return PROJECTS.filter((p) => p.category === activeFilter);
  }, [activeFilter]);

  const sectionRefs = useRef({});

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: 0 }
    );

    Object.values(sectionRefs.current).forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const handleNavClick = (event, id) => {
    event.preventDefault();
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      <Header
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        activeSection={activeSection}
        onNavClick={handleNavClick}
      />
      <main>
        <Hero onNavClick={handleNavClick} />
        <About sectionRef={(el) => (sectionRefs.current.about = el)} />
        <Gallery
          sectionRef={(el) => (sectionRefs.current.gallery = el)}
          categories={categories}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          projects={visibleProjects}
        />
        <Services sectionRef={(el) => (sectionRefs.current.services = el)} />
        <Contact sectionRef={(el) => (sectionRefs.current.contact = el)} />
      </main>
      <Footer onNavClick={handleNavClick} />
    </>
  );
}

function Header({ menuOpen, setMenuOpen, activeSection, onNavClick }) {
  return (
    <header className="site-header">
      <div className="container">
        <nav className="nav" aria-label="Main navigation">
          <a
            href="#top"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
              setMenuOpen(false);
            }}
          >
            Sara <span>Malik</span>
          </a>

          <ul className="nav-links">
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={activeSection === item.id ? 'active' : ''}
                  onClick={(e) => onNavClick(e, item.id)}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>

          <button
            type="button"
            className="menu-btn"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </nav>

        {menuOpen && (
          <ul className="mobile-menu" id="mobile-menu">
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <a href={`#${item.id}`} onClick={(e) => onNavClick(e, item.id)}>
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </header>
  );
}

function Hero({ onNavClick }) {
  return (
    <section className="hero" id="top">
      <div className="container">
        <div className="hero-grid">
          <div>
            <p className="eyebrow">Freelance Photographer</p>
            <h1>
              Hi, I&apos;m Sara Malik — I photograph <span className="accent">honest moments</span> in beautiful light.
            </h1>
            <p className="hero-tagline">
              Portrait, editorial and travel photography for people and brands who want images that feel
              like a memory, not a pose.
            </p>
            <div className="hero-actions">
              <a
                href="#gallery"
                className="btn btn-primary"
                onClick={(e) => onNavClick(e, 'gallery')}
              >
                View the gallery
              </a>
              <a
                href="#contact"
                className="btn btn-secondary"
                onClick={(e) => onNavClick(e, 'contact')}
              >
                Book a session
              </a>
            </div>

            <div className="hero-stats">
              <div>
                <div className="stat-value">9</div>
                <div className="stat-label">Years shooting</div>
              </div>
              <div>
                <div className="stat-value">140+</div>
                <div className="stat-label">Sessions delivered</div>
              </div>
              <div>
                <div className="stat-value">12</div>
                <div className="stat-label">Countries visited</div>
              </div>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <span className="hero-visual-caption">Portrait · Editorial · Travel</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function About({ sectionRef }) {
  return (
    <section className="section" id="about" ref={sectionRef}>
      <div className="container">
        <div className="section-head">
          <p className="eyebrow">About</p>
          <h2>A calm presence behind the camera</h2>
        </div>

        <div className="about-grid">
          <div className="about-body">
            <p>
              I&apos;m a freelance photographer based between the coast and the city, working with
              families, small brands and magazines. My approach is quiet and observational — I look for
              the in-between moments rather than the staged ones.
            </p>
            <p>
              Most of my work is shot in natural light, with a small kit and a lot of patience. I edit
              everything myself so the final gallery feels consistent, warm and true to the day.
            </p>

            <ul className="about-facts">
              <li>
                <span className="dot" aria-hidden="true" />
                <span>Available for local sessions and travel commissions.</span>
              </li>
              <li>
                <span className="dot" aria-hidden="true" />
                <span>Galleries delivered within 10 working days.</span>
              </li>
              <li>
                <span className="dot" aria-hidden="true" />
                <span>Comfortable directing small teams and styling on set.</span>
              </li>
            </ul>
          </div>

          <div className="about-card">
            <h3>How I work</h3>
            <p>
              Every project starts with a short call to understand the story you want to tell. From there
              I share a simple shot list, a mood board and a timeline — no surprises on the day.
            </p>
            <p style={{ marginTop: '12px' }}>
              After the shoot you get a curated online gallery, high-resolution downloads and a set of
              web-ready files for social and print.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Gallery({ sectionRef, categories, activeFilter, onFilterChange, projects }) {
  return (
    <section className="section" id="gallery" ref={sectionRef}>
      <div className="container">
        <div className="section-head">
          <p className="eyebrow">Gallery</p>
          <h2>Selected projects</h2>
          <p className="muted">
            A mix of personal series and client commissions. Filter by category to narrow things down.
          </p>
        </div>

        <div className="filters" role="group" aria-label="Filter projects by category">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className={`filter-btn${activeFilter === category ? ' active' : ''}`}
              aria-pressed={activeFilter === category}
              onClick={() => onFilterChange(category)}
            >
              {category}
            </button>
          ))}
        </div>

        {projects.length === 0 ? (
          <div className="empty-state">
            No projects in this category yet — try another filter.
          </div>
        ) : (
          <div className="gallery-grid">
            {projects.map((project) => (
              <article className="project-card" key={project.id}>
                <div
                  className="project-visual"
                  style={{ background: project.gradient }}
                  aria-hidden="true"
                >
                  <span>{project.emoji}</span>
                </div>
                <div className="project-body">
                  <h3>{project.title}</h3>
                  <p className="project-desc">{project.description}</p>
                  <div className="tags">
                    {project.tags.map((tag) => (
                      <span className="tag" key={tag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                  <a
                    href="#contact"
                    className="btn btn-secondary btn-sm project-link"
                    onClick={(e) => {
                      e.preventDefault();
                      const el = document.getElementById('contact');
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                  >
                    Enquire about this
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Services({ sectionRef }) {
  return (
    <section className="section" id="services" ref={sectionRef}>
      <div className="container">
        <div className="section-head">
          <p className="eyebrow">Services</p>
          <h2>What I can shoot for you</h2>
          <p className="muted">
            Every package includes a pre-shoot call, edited images and a private online gallery.
          </p>
        </div>

        <div className="services-grid">
          {SERVICES.map((service) => (
            <article className="service-card" key={service.id}>
              <span className="service-icon" aria-hidden="true">
                {service.icon}
              </span>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              <span className="service-price">{service.price}</span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Contact({ sectionRef }) {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const validate = (values) => {
    const next = {};
    if (!values.name.trim()) {
      next.name = 'Please enter your name.';
    }
    if (!values.email.trim()) {
      next.email = 'Please enter your email address.';
    } else if (!EMAIL_PATTERN.test(values.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (!values.message.trim()) {
      next.message = 'Please tell me a little about your project.';
    } else if (values.message.trim().length < 10) {
      next.message = 'Please add a few more details (at least 10 characters).';
    }
    return next;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (touched[name]) {
      const nextErrors = validate({ ...form, [name]: value });
      setErrors((prev) => ({ ...prev, [name]: nextErrors[name] }));
    }
  };

  const handleBlur = (event) => {
    const { name } = event.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    const nextErrors = validate(form);
    setErrors((prev) => ({ ...prev, [name]: nextErrors[name] }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    setTouched({ name: true, email: true, message: true });

    if (Object.keys(nextErrors).length === 0) {
      setSubmitted(true);
      setForm({ name: '', email: '', message: '' });
      setTouched({});
    }
  };

  return (
    <section className="section" id="contact" ref={sectionRef}>
      <div className="container">
        <div className="section-head">
          <p className="eyebrow">Contact</p>
          <h2>Let&apos;s plan your shoot</h2>
        </div>

        <div className="contact-grid">
          <div className="contact-info">
            <p>
              Tell me a little about what you have in mind — dates, location and the kind of images you
              need. I reply to every enquiry within two working days.
            </p>
            <ul className="contact-list">
              <li>
                <span className="label">Email</span>
                <a href="mailto:hello@saramalik.photo">hello@saramalik.photo</a>
              </li>
              <li>
                <span className="label">Instagram</span>
                <a href="https://instagram.com" target="_blank" rel="noreferrer">
                  @saramalik.photo
                </a>
              </li>
              <li>
                <span className="label">Based in</span>
                <span>Coastal studio, available for travel</span>
              </li>
            </ul>
          </div>

          <div className="form-card">
            {submitted ? (
              <div className="success-banner" role="status">
                <h3>Thank you — your message is on its way.</h3>
                <p>
                  I&apos;ll get back to you at the email you provided within two working days. If it&apos;s
                  urgent, email hello@saramalik.photo directly.
                </p>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSubmitted(false)}
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                <div className="field">
                  <label htmlFor="name">
                    Name <span className="req" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    value={form.name}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={errors.name ? 'invalid' : ''}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? 'name-error' : undefined}
                    autoComplete="name"
                  />
                  {errors.name && (
                    <span className="error" id="name-error" role="alert">
                      {errors.name}
                    </span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="email">
                    Email <span className="req" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={errors.email ? 'invalid' : ''}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'email-error' : undefined}
                    autoComplete="email"
                  />
                  {errors.email && (
                    <span className="error" id="email-error" role="alert">
                      {errors.email}
                    </span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="message">
                    Message <span className="req" aria-hidden="true">*</span>
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    value={form.message}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={errors.message ? 'invalid' : ''}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? 'message-error' : undefined}
                  />
                  {errors.message && (
                    <span className="error" id="message-error" role="alert">
                      {errors.message}
                    </span>
                  )}
                </div>

                <button type="submit" className="btn btn-primary">
                  Send message
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer({ onNavClick }) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-inner">
          <p>© {new Date().getFullYear()} Sara Malik Photography. All rights reserved.</p>
          <ul className="footer-links">
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <a href={`#${item.id}`} onClick={(e) => onNavClick(e, item.id)}>
                  {item.label}
                </a>
              </li>
            ))}
            <li>
              <a href="mailto:hello@saramalik.photo">Email</a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

export default App;
