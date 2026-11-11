import { useState } from 'react';

const projects = [
  {
    id: 'p1',
    title: 'Golden Hour Wedding',
    description: 'Intimate outdoor ceremony captured in warm evening light.',
    category: 'Wedding',
    tags: ['Wedding', 'Outdoor', 'Natural Light'],
    emoji: '💍',
    gradient: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
  },
  {
    id: 'p2',
    title: 'Urban Portraits',
    description: 'Editorial portrait series shot in the city center.',
    category: 'Portrait',
    tags: ['Portrait', 'Editorial', 'Urban'],
    emoji: '📸',
    gradient: 'linear-gradient(135deg, #8B5A2B 0%, #2B1D14 100%)',
  },
  {
    id: 'p3',
    title: 'Mountain Landscapes',
    description: 'A week-long trek documenting alpine scenery and light.',
    category: 'Landscape',
    tags: ['Landscape', 'Travel', 'Nature'],
    emoji: '🏔️',
    gradient: 'linear-gradient(135deg, #0EA5E9 0%, #0369A1 100%)',
  },
  {
    id: 'p4',
    title: 'Product Launch Set',
    description: 'Clean studio product photography for a skincare brand.',
    category: 'Commercial',
    tags: ['Commercial', 'Studio', 'Product'],
    emoji: '🧴',
    gradient: 'linear-gradient(135deg, #D97706 0%, #8B5A2B 100%)',
  },
  {
    id: 'p5',
    title: 'Family Reunion',
    description: 'Candid moments from a three-generation family gathering.',
    category: 'Portrait',
    tags: ['Portrait', 'Candid', 'Family'],
    emoji: '👨‍👩‍👧',
    gradient: 'linear-gradient(135deg, #F59E0B 0%, #B45309 100%)',
  },
  {
    id: 'p6',
    title: 'Coastal Road Trip',
    description: 'Travel documentary along the northern coastline.',
    category: 'Landscape',
    tags: ['Landscape', 'Travel', 'Documentary'],
    emoji: '🌊',
    gradient: 'linear-gradient(135deg, #0EA5E9 0%, #0B7C8C 100%)',
  },
  {
    id: 'p7',
    title: 'Brand Storytelling',
    description: 'Behind-the-scenes visuals for a local coffee roaster.',
    category: 'Commercial',
    tags: ['Commercial', 'Brand', 'Lifestyle'],
    emoji: '☕',
    gradient: 'linear-gradient(135deg, #8B5A2B 0%, #D97706 100%)',
  },
  {
    id: 'p8',
    title: 'Engagement Session',
    description: 'Sunset engagement shoot in the countryside.',
    category: 'Wedding',
    tags: ['Wedding', 'Engagement', 'Sunset'],
    emoji: '💛',
    gradient: 'linear-gradient(135deg, #F59E0B 0%, #CF3338 100%)',
  },
];

const categories = ['All', 'Wedding', 'Portrait', 'Landscape', 'Commercial'];

const services = [
  {
    id: 's1',
    icon: '💍',
    title: 'Wedding Photography',
    description: 'Full-day coverage, edited gallery, and print-ready files.',
    price: 'From $1,800',
  },
  {
    id: 's2',
    icon: '📸',
    title: 'Portrait Sessions',
    description: 'Individual, couple, or family portraits on location.',
    price: 'From $350',
  },
  {
    id: 's3',
    icon: '🏔️',
    title: 'Travel & Landscape',
    description: 'Editorial and stock photography for travel brands.',
    price: 'From $600',
  },
  {
    id: 's4',
    icon: '🧴',
    title: 'Commercial & Product',
    description: 'Studio or lifestyle product imagery for campaigns.',
    price: 'From $900',
  },
];

const navLinks = [
  { href: '#about', label: 'About' },
  { href: '#gallery', label: 'Gallery' },
  { href: '#services', label: 'Services' },
  { href: '#contact', label: 'Contact' },
];

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState('All');
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const filteredProjects =
    activeFilter === 'All'
      ? projects
      : projects.filter((p) => p.category === activeFilter);

  function handleNavClick() {
    setMenuOpen(false);
  }

  function validate(values) {
    const next = {};
    if (!values.name.trim()) {
      next.name = 'Please enter your name.';
    }
    if (!values.email.trim()) {
      next.email = 'Please enter your email.';
    } else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (!values.message.trim()) {
      next.message = 'Please enter a message.';
    }
    return next;
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  function handleBlur(e) {
    const { name } = e.target;
    const fieldErrors = validate(form);
    if (fieldErrors[name]) {
      setErrors((prev) => ({ ...prev, [name]: fieldErrors[name] }));
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const fieldErrors = validate(form);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length === 0) {
      setSubmitted(true);
      setForm({ name: '', email: '', message: '' });
    }
  }

  return (
    <>
      <header className="header">
        <div className="container header-inner">
          <a href="#top" className="logo" onClick={handleNavClick}>
            Sara Malik
          </a>
          <nav aria-label="Main navigation">
            <ul className="nav-desktop">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>
          <button
            className="menu-btn"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>
        {menuOpen && (
          <nav aria-label="Mobile navigation">
            <ul className="nav-mobile container">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <a href={link.href} onClick={handleNavClick}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <main id="top">
        {/* Hero */}
        <section className="hero">
          <div className="container hero-content">
            <span className="hero-eyebrow">Freelance Photographer</span>
            <h1>Sara Malik</h1>
            <p className="hero-tagline">
              I capture honest, light-filled stories — weddings, portraits, and
              landscapes that feel like the moment they were taken.
            </p>
            <div className="hero-actions">
              <a href="#gallery" className="btn btn-primary">
                View Gallery
              </a>
              <a href="#contact" className="btn btn-secondary">
                Book a Session
              </a>
            </div>
          </div>
        </section>

        {/* About */}
        <section id="about">
          <div className="container">
            <div className="section-head">
              <h2>About</h2>
              <p>A little about how I work and what drives me.</p>
            </div>
            <div className="about-grid">
              <div className="about-visual" aria-hidden="true">
                📷
              </div>
              <div className="about-text">
                <p>
                  I'm Sara, a freelance photographer based in the Pacific
                  Northwest. For the past eight years I've been documenting
                  weddings, families, and brands with a calm, observational
                  approach.
                </p>
                <p>
                  My work is rooted in natural light and genuine moments. I
                  believe the best photographs happen when people forget the
                  camera is there — so I keep sessions relaxed, unhurried, and
                  collaborative.
                </p>
                <div className="about-stats">
                  <div className="stat">
                    <div className="stat-value">8+</div>
                    <div className="stat-label">Years experience</div>
                  </div>
                  <div className="stat">
                    <div className="stat-value">240+</div>
                    <div className="stat-label">Sessions shot</div>
                  </div>
                  <div className="stat">
                    <div className="stat-value">12</div>
                    <div className="stat-label">Countries visited</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Gallery */}
        <section id="gallery">
          <div className="container">
            <div className="section-head">
              <h2>Gallery</h2>
              <p>Selected work across weddings, portraits, and landscapes.</p>
            </div>
            <div className="filter-bar" role="group" aria-label="Filter projects by category">
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={`filter-btn${activeFilter === cat ? ' active' : ''}`}
                  onClick={() => setActiveFilter(cat)}
                  aria-pressed={activeFilter === cat}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="gallery-grid">
              {filteredProjects.map((project) => (
                <article className="project-card" key={project.id}>
                  <div
                    className="project-visual"
                    style={{ background: project.gradient }}
                    aria-hidden="true"
                  >
                    {project.emoji}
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
                    <a href="#contact" className="project-link">
                      View project
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Services */}
        <section id="services">
          <div className="container">
            <div className="section-head">
              <h2>Services</h2>
              <p>Photography packages tailored to your story and budget.</p>
            </div>
            <div className="services-grid">
              {services.map((service) => (
                <div className="service-card" key={service.id}>
                  <div className="service-icon" aria-hidden="true">
                    {service.icon}
                  </div>
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>
                  <div className="service-price">{service.price}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Contact */}
        <section id="contact">
          <div className="container">
            <div className="section-head">
              <h2>Contact</h2>
              <p>Tell me about your project and I'll get back within two days.</p>
            </div>
            <div className="contact-grid">
              <div className="contact-info">
                <p>
                  Whether it's a wedding, a portrait session, or a commercial
                  shoot, I'd love to hear about it. Send a message or reach out
                  directly.
                </p>
                <ul className="contact-links">
                  <li>
                    <span className="icon" aria-hidden="true">
                      ✉️
                    </span>
                    <a href="mailto:sara@saramalikphoto.com">
                      sara@saramalikphoto.com
                    </a>
                  </li>
                  <li>
                    <span className="icon" aria-hidden="true">
                      📞
                    </span>
                    <a href="tel:+15551234567">+1 (555) 123-4567</a>
                  </li>
                  <li>
                    <span className="icon" aria-hidden="true">
                      📷
                    </span>
                    <a
                      href="https://instagram.com"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      @saramalikphoto
                    </a>
                  </li>
                  <li>
                    <span className="icon" aria-hidden="true">
                      💼
                    </span>
                    <a
                      href="https://linkedin.com"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      linkedin.com/in/saramalik
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                {submitted ? (
                  <div className="form-success" role="status">
                    <strong>Thank you, your message has been sent!</strong>
                    <p>
                      I'll review your note and reply within two business days.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate>
                    <div className="form-group">
                      <label htmlFor="name">
                        Name <span className="required">*</span>
                      </label>
                      <input
                        id="name"
                        name="name"
                        type="text"
                        value={form.name}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        aria-invalid={Boolean(errors.name)}
                        aria-describedby={errors.name ? 'name-error' : undefined}
                      />
                      {errors.name && (
                        <span className="form-error" id="name-error" role="alert">
                          {errors.name}
                        </span>
                      )}
                    </div>

                    <div className="form-group">
                      <label htmlFor="email">
                        Email <span className="required">*</span>
                      </label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        value={form.email}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={
                          errors.email ? 'email-error' : undefined
                        }
                      />
                      {errors.email && (
                        <span
                          className="form-error"
                          id="email-error"
                          role="alert"
                        >
                          {errors.email}
                        </span>
                      )}
                    </div>

                    <div className="form-group">
                      <label htmlFor="message">
                        Message <span className="required">*</span>
                      </label>
                      <textarea
                        id="message"
                        name="message"
                        value={form.message}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        aria-invalid={Boolean(errors.message)}
                        aria-describedby={
                          errors.message ? 'message-error' : undefined
                        }
                      />
                      {errors.message && (
                        <span
                          className="form-error"
                          id="message-error"
                          role="alert"
                        >
                          {errors.message}
                        </span>
                      )}
                    </div>

                    <button type="submit" className="btn btn-primary">
                      Send Message
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <p>© {new Date().getFullYear()} Sara Malik Photography. All rights reserved.</p>
          <ul className="footer-links">
            <li>
              <a href="mailto:sara@saramalikphoto.com">Email</a>
            </li>
            <li>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                Instagram
              </a>
            </li>
            <li>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                LinkedIn
              </a>
            </li>
          </ul>
        </div>
      </footer>
    </>
  );
}

export default App;
