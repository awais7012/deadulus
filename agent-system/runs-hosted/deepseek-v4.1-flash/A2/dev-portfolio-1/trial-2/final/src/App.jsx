// filepath: src/App.jsx
import React, { useState, useMemo } from 'react';

// --- Data ---
const SARA_DATA = {
  name: "Sara Malik",
  role: "Freelance Photographer",
  tagline: "Capturing authentic moments with light and shadow.",
  about: "I am a visual storyteller based in the Pacific Northwest, specializing in lifestyle and commercial portraiture. My approach blends technical precision with an intuitive understanding of human emotion. I believe the best photos aren't taken; they are discovered.",
  services: [
    { title: "Portrait Sessions", description: "Personal branding, family, and lifestyle portraits." },
    { title: "Commercial Shoots", description: "Product photography and brand campaigns." },
    { title: "Event Coverage", description: "Capturing the energy of weddings and corporate gatherings." },
    { title: "Fine Art Prints", description: "Curated collections available for high-end interior design." },
  ],
  projects: [
    { id: 1, title: "Urban Echoes", description: "A series exploring the solitude of city life at dawn.", tags: ["Street", "Monochrome"], category: "Street" },
    { id: 2, title: "Coastal Serenity", description: "Golden hour portraits against the dramatic Pacific coastline.", tags: ["Portrait", "Nature"], category: "Nature" },
    { id: 3, title: "The Artisan's Hands", description: "Detailed shots of a local ceramicist at work.", tags: ["Commercial", "Detail"], category: "Commercial" },
    { id: 4, title: "Forest Whispers", description: "Moody, ethereal shots within an old-growth forest setting.", tags: ["Nature", "Atmospheric"], category: "Nature" },
    { id: 5, title: "Modern Executive", description: "High-end headshots for tech industry leaders.", tags: ["Portrait", "Corporate"], category: "Portrait" },
    { id: 6, title: "Market Day Hustle", description: "Vibrant, candid moments from a bustling weekend farmer's market.", tags: ["Street", "Candid"], category: "Street" },
    { id: 7, title: "Studio Minimalism", description: "Clean, high-key portraits emphasizing form and light.", tags: ["Portrait", "Studio"], category: "Portrait" },
  ]
};

// --- Components ---

// 1. Navigation Component
const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const navItems = [
    { name: 'About', href: '#about' },
    { name: 'Projects', href: '#projects' },
    { name: 'Services', href: '#services' },
    { name: 'Contact', href: '#contact' },
  ];

  return (
    <header>
      <div className="container nav-bar">
        <a href="#hero" className="brand">
          {SARA_DATA.name.split(' ')[0]}
        </a>

        <nav>
          <button
            type="button"
            className="menu-toggle-icon"
            aria-label="Toggle navigation menu"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            &#9776;
          </button>
          <ul className={`nav-list ${isMenuOpen ? 'active' : ''}`}>
            {navItems.map((item) => (
              <li key={item.name}>
                <a
                  href={item.href}
                  className="nav-link"
                  onClick={() => setIsMenuOpen(false)}
                >
                  {item.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
};

// 2. Hero Section
const Hero = () => (
  <section id="hero" className="hero">
    <div className="container">
      <h1>{SARA_DATA.name}</h1>
      <p className="hero-role">{SARA_DATA.role}</p>
      <p className="hero-tagline">{SARA_DATA.tagline}</p>
      <div className="hero-actions">
        <a href="#projects">
          <button type="button" className="btn-primary">View Portfolio</button>
        </a>
        <a href="#contact">
          <button type="button" className="btn-secondary">Get in Touch</button>
        </a>
      </div>
    </div>
  </section>
);

// 3. About Section
const About = () => (
  <section id="about">
    <div className="container">
      <h2>About Me</h2>
      <p className="about-text">{SARA_DATA.about}</p>
    </div>
  </section>
);

// 4. Projects Section
const Projects = () => {
  const [selectedFilter, setSelectedFilter] = useState('All');

  const allCategories = useMemo(() => {
    const categories = new Set(SARA_DATA.projects.map(p => p.category));
    return ['All', ...Array.from(categories)];
  }, []);

  const filteredProjects = useMemo(() => {
    if (selectedFilter === 'All') {
      return SARA_DATA.projects;
    }
    return SARA_DATA.projects.filter(p => p.category === selectedFilter);
  }, [selectedFilter]);

  return (
    <section id="projects">
      <div className="container">
        <h2>Featured Work</h2>

        <div className="filter-buttons">
          {allCategories.map(cat => (
            <button
              key={cat}
              type="button"
              className={`filter-btn ${selectedFilter === cat ? 'active' : ''}`}
              onClick={() => setSelectedFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="project-grid">
          {filteredProjects.length > 0 ? (
            filteredProjects.map(project => (
              <div key={project.id} className="card">
                <div className="project-card-content">
                  <h3 className="project-title">{project.title}</h3>
                  <p className="small-text project-desc">{project.description}</p>
                  <div className="project-tags">
                    {project.tags.map(tag => (
                      <span key={tag} className="tag-chip">{tag}</span>
                    ))}
                  </div>
                  <button type="button" className="btn-secondary project-btn">
                    View Details
                  </button>
                </div>
              </div>
            ))
          ) : (
            <p className="empty-state">
              No projects found in the "{selectedFilter}" category.
            </p>
          )}
        </div>
      </div>
    </section>
  );
};

// 5. Services Section
const Services = () => (
  <section id="services">
    <div className="container">
      <h2>Services Offered</h2>
      <ul className="services-list">
        {SARA_DATA.services.map((service, index) => (
          <li key={index} className="service-item">
            <h3>{service.title}</h3>
            <p>{service.description}</p>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

// 6. Contact Section
const Contact = () => {
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submittedName, setSubmittedName] = useState('');

  const validate = () => {
    const tempErrors = {};
    let isValid = true;

    if (!formData.name.trim()) {
      tempErrors.name = "Name is required.";
      isValid = false;
    }
    if (!formData.email.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(formData.email)) {
      tempErrors.email = "A valid email address is required.";
      isValid = false;
    }
    if (!formData.message.trim()) {
      tempErrors.message = "Message cannot be empty.";
      isValid = false;
    }
    setErrors(tempErrors);
    return isValid;
  };

  const handleChange = (e) => {
    const { id, value } = e.target;
    setFormData(prev => ({ ...prev, [id]: value }));
    if (errors[id]) {
      setErrors(prev => ({ ...prev, [id]: '' }));
    }
  };

  const handleBlur = (e) => {
    const { id } = e.target;
    const newErrors = { ...errors };
    if (id === 'name' && !formData.name.trim()) {
      newErrors.name = "Name is required.";
    }
    if (id === 'email') {
      if (!formData.email.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(formData.email)) {
        newErrors.email = "A valid email address is required.";
      } else {
        newErrors.email = '';
      }
    }
    if (id === 'message' && !formData.message.trim()) {
      newErrors.message = "Message cannot be empty.";
    }
    setErrors(newErrors);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      setIsSubmitting(true);
      const nameToShow = formData.name;
      setTimeout(() => {
        setIsSubmitting(false);
        setIsSubmitted(true);
        setSubmittedName(nameToShow);
        setFormData({ name: '', email: '', message: '' });
      }, 800);
    }
  };

  if (isSubmitted) {
    return (
      <section id="contact" className="contact-success">
        <div className="container">
          <div className="success-message">
            <h3>Thank you, {submittedName}!</h3>
            <p>Your message has been received. I will get back to you within 48 hours.</p>
          </div>
          <a href="mailto:sara.malik.photo@example.com">
            sara.malik.photo@example.com
          </a>
        </div>
      </section>
    );
  }

  return (
    <section id="contact">
      <div className="container">
        <h2>Let's Create Something Beautiful</h2>
        <p className="contact-intro">
          Whether you have a specific vision or just an idea, I'm here to help bring it to life through photography.
        </p>

        <div className="contact-grid">
          <div className="form-area">
            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="name">Name *</label>
                <input
                  type="text"
                  id="name"
                  value={formData.name}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  required
                />
                {errors.name && (
                  <span className="error-message" role="alert">{errors.name}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="email">Email *</label>
                <input
                  type="email"
                  id="email"
                  value={formData.email}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  required
                />
                {errors.email && (
                  <span className="error-message" role="alert">{errors.email}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="message">Message *</label>
                <textarea
                  id="message"
                  rows="6"
                  value={formData.message}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  required
                />
                {errors.message && (
                  <span className="error-message" role="alert">{errors.message}</span>
                )}
              </div>

              <button
                type="submit"
                className="btn-primary submit-btn"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>

          <div className="social-area">
            <h3>Connect with me</h3>
            <p>Find my work and updates across different platforms.</p>
            <ul className="social-list">
              <li>
                <a href="mailto:sara.malik.photo@example.com">
                  ✉️ sara.malik.photo@example.com
                </a>
              </li>
              <li>
                <a href="#contact">📸 Instagram (@SaraMalikPhoto)</a>
              </li>
              <li>
                <a href="#contact">💼 LinkedIn / Portfolio</a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};

// 7. Footer Component
const Footer = () => (
  <footer>
    <div className="container">
      <p className="small-text">
        &copy; {new Date().getFullYear()} {SARA_DATA.name}. All rights reserved. Built with passion and light.
      </p>
    </div>
  </footer>
);

// --- Main App Component ---
const App = () => {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <About />
        <Projects />
        <Services />
        <Contact />
      </main>
      <Footer />
    </>
  );
};

export default App;
// End of App.jsx
