import React, { useState } from 'react';
import './index.css';

const App = () => {
  const [activeSection, setActiveSection] = useState('hero');
  const [filter, setFilter] = useState('all');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [formMessage, setFormMessage] = useState('');

  const projects = [
    { id: 1, title: 'Wedding Photography', category: 'Photography', tags: ['Wedding', 'Photography'], image: 'https://via.placeholder.com/240' },
    { id: 2, title: 'Portrait Photography', category: 'Photography', tags: ['Portrait', 'Photography'], image: 'https://via.placeholder.com/240' },
    { id: 3, title: 'Travel Photography', category: 'Photography', tags: ['Travel', 'Photography'], image: 'https://via.placeholder.com/240' },
    { id: 4, title: 'Event Photography', category: 'Photography', tags: ['Event', 'Photography'], image: 'https://via.placeholder.com/240' },
    { id: 5, title: 'Fashion Photography', category: 'Photography', tags: ['Fashion', 'Photography'], image: 'https://via.placeholder.com/240' },
    { id: 6, title: 'Landscape Photography', category: 'Photography', tags: ['Landscape', 'Photography'], image: 'https://via.placeholder.com/240' },
  ];

  const services = [
    { id: 1, title: 'Wedding Photography', description: 'Professional wedding photography services.' },
    { id: 2, title: 'Portrait Photography', description: 'Capturing your unique style in stunning portraits.' },
    { id: 3, title: 'Travel Photography', description: 'Documenting your adventures with beautiful images.' },
    { id: 4, title: 'Event Photography', description: 'Capturing the essence of your special events.' },
    { id: 5, title: 'Fashion Photography', description: 'Professional fashion photography services.' },
    { id: 6, title: 'Landscape Photography', description: 'Capturing the beauty of nature in stunning images.' },
  ];

  const handleScroll = () => {
    const sections = document.querySelectorAll('.section');
    sections.forEach(section => {
      const rect = section.getBoundingClientRect();
      if (rect.top <= window.innerHeight / 2 && rect.bottom >= window.innerHeight / 2) {
        setActiveSection(section.id);
      }
    });
  };

  const handleFilterChange = (event) => {
    setFilter(event.target.value);
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    if (!name || !email || !message) {
      setFormMessage('Please fill out all fields.');
      return;
    }
    if (!email.match(/^[^@\s]+@[^@\s]+\.[^@\s]+$/)) {
      setFormMessage('Please enter a valid email address.');
      return;
    }
    setFormMessage('Thank you for your message!');
    setName('');
    setEmail('');
    setMessage('');
  };

  React.useEffect(() => {
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="container">
      <header className="header">
        <nav className="header__nav">
          <a href="#hero" onClick={() => setActiveSection('hero')}>Home</a>
          <a href="#about" onClick={() => setActiveSection('about')}>About</a>
          <a href="#gallery" onClick={() => setActiveSection('gallery')}>Gallery</a>
          <a href="#services" onClick={() => setActiveSection('services')}>Services</a>
          <a href="#contact" onClick={() => setActiveSection('contact')}>Contact</a>
        </nav>
      </header>

      <section id="hero" className={`section section--hero ${activeSection === 'hero' ? 'active' : ''}`}>
        <div className="hero">
          <h1 className="hero__title">Sara Malik</h1>
          <p className="hero__tagline">Freelance Photographer</p>
          <div className="hero__buttons">
            <a href="#gallery" className="hero__button" onClick={() => setActiveSection('gallery')}>View Portfolio</a>
            <a href="#contact" className="hero__button" onClick={() => setActiveSection('contact')}>Get in Touch</a>
          </div>
        </div>
      </section>

      <section id="about" className={`section ${activeSection === 'about' ? 'active' : ''}`}>
        <div className="about">
          <h2 className="about__title">About</h2>
          <p className="about__text">Sara Malik is a passionate freelance photographer specializing in capturing life's moments in stunning images. With years of experience, Sara brings a unique perspective and creativity to every project.</p>
        </div>
      </section>

      <section id="gallery" className={`section ${activeSection === 'gallery' ? 'active' : ''}`}>
        <div className="gallery">
          <div className="gallery__filters">
            <button className="gallery__filter" onClick={() => setFilter('all')} disabled={filter === 'all'}>All</button>
            <button className="gallery__filter" onClick={() => setFilter('photography')} disabled={filter === 'photography'}>Photography</button>
            <button className="gallery__filter" onClick={() => setFilter('wedding')} disabled={filter === 'wedding'}>Wedding</button>
            <button className="gallery__filter" onClick={() => setFilter('portrait')} disabled={filter === 'portrait'}>Portrait</button>
            <button className="gallery__filter" onClick={() => setFilter('travel')} disabled={filter === 'travel'}>Travel</button>
            <button className="gallery__filter" onClick={() => setFilter('event')} disabled={filter === 'event'}>Event</button>
            <button className="gallery__filter" onClick={() => setFilter('fashion')} disabled={filter === 'fashion'}>Fashion</button>
            <button className="gallery__filter" onClick={() => setFilter('landscape')} disabled={filter === 'landscape'}>Landscape</button>
          </div>
          {projects.filter(project => filter === 'all' || project.category.toLowerCase() === filter).map(project => (
            <div key={project.id} className="gallery__item">
              <img src={project.image} alt={project.title} />
              <div className="gallery__item__title">{project.title}</div>
            </div>
          ))}
        </div>
      </section>

      <section id="services" className={`section ${activeSection === 'services' ? 'active' : ''}`}>
        <div className="services">
          <h2 className="services__title">Services</h2>
          {services.map(service => (
            <div key={service.id} className="services__item">
              <h3 className="services__item__title">{service.title}</h3>
              <p className="services__item__description">{service.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="contact" className={`section section--contact ${activeSection === 'contact' ? 'active' : ''}`}>
        <div className="contact">
          <h2 className="contact__title">Contact</h2>
          <form className="contact__form" onSubmit={handleFormSubmit}>
            <label htmlFor="name">Name</label>
            <input type="text" id="name" name="name" value={name} onChange={(e) => setName(e.target.value)} required />
            <label htmlFor="email">Email</label>
            <input type="email" id="email" name="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <label htmlFor="message">Message</label>
            <textarea id="message" name="message" value={message} onChange={(e) => setMessage(e.target.value)} required></textarea>
            <button type="submit" className="contact__form__button">Send Message</button>
            {formMessage && <p className="contact__form__message" role="alert">{formMessage}</p>}
          </form>
        </div>
      </section>

      <footer className="footer">
        <div className="footer__links">
          <a href="mailto:sara.malik@example.com" className="footer__link">Email</a>
          <a href="https://www.linkedin.com/in/saramalik" className="footer__link">LinkedIn</a>
          <a href="https://www.instagram.com/saramalik" className="footer__link">Instagram</a>
        </div>
      </footer>
    </div>
  );
};

export default App;
