import React, { useState } from 'react';
import './index.css';

const App = () => {
  const [activeCategory, setActiveCategory] = useState('all');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [formMessage, setFormMessage] = useState('');

  const projects = [
    { id: 1, title: 'Wedding Photography', description: 'Capturing the essence of love', tags: ['wedding', 'photography'], category: 'photography' },
    { id: 2, title: 'Travel Photography', description: 'Exploring the world through my lens', tags: ['travel', 'photography'], category: 'photography' },
    { id: 3, title: 'Portrait Photography', description: 'Capturing individual beauty', tags: ['portrait', 'photography'], category: 'photography' },
    { id: 4, title: 'Brand Photography', description: 'Branding for businesses', tags: ['brand', 'photography'], category: 'photography' },
    { id: 5, title: 'Event Photography', description: 'Documenting special moments', tags: ['event', 'photography'], category: 'photography' },
    { id: 6, title: 'Food Photography', description: 'Culinary delights', tags: ['food', 'photography'], category: 'photography' },
  ];

  const services = [
    'Wedding Photography',
    'Travel Photography',
    'Portrait Photography',
    'Brand Photography',
    'Event Photography',
    'Food Photography',
  ];

  const handleCategoryChange = (category) => {
    setActiveCategory(category);
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!name || !email || !message) {
      setFormMessage('Please fill out all fields.');
      return;
    }
    setFormMessage('Thank you for your message!');
    setName('');
    setEmail('');
    setMessage('');
  };

  const filteredProjects = projects.filter(project => activeCategory === 'all' || project.category === activeCategory);

  return (
    <div className="container">
      <header className="section section--hero">
        <h1>Sara Malik</h1>
        <h2>Freelance Photographer</h2>
        <button>Portfolio</button>
        <button>Contact</button>
      </header>
      <section className="section section--about">
        <h2>About</h2>
        <p>Hello! I'm Sara Malik, a freelance photographer based in [City]. With a passion for capturing the beauty of the world through my lens, I offer a wide range of photography services including weddings, travel, portraits, branding, events, and food photography. Let's connect and explore the possibilities together!</p>
      </section>
      <section className="section section--gallery">
        <h2>Gallery</h2>
        <div className="tags">
          {['all', ...new Set(projects.map(project => project.category))].map(category => (
            <button key={category} onClick={() => handleCategoryChange(category)} className={category === activeCategory ? 'active' : ''}>
              {category}
            </button>
          ))}
        </div>
        <div className="grid">
          {filteredProjects.map(project => (
            <div key={project.id} className="card">
              <div className="card__content">
                <h3 className="card__title">{project.title}</h3>
                <p className="card__description">{project.description}</p>
                <div className="card__tags">
                  {project.tags.map(tag => (
                    <span key={tag} className="card__tag">{tag}</span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="section section--services">
        <h2>Services</h2>
        <ul>
          {services.map(service => (
            <li key={service}>{service}</li>
          ))}
        </ul>
      </section>
      <section className="section section--contact">
        <h2>Contact</h2>
        <form onSubmit={handleFormSubmit} className="form">
          <label htmlFor="name">Name</label>
          <input type="text" id="name" name="name" value={name} onChange={e => setName(e.target.value)} required />
          <label htmlFor="email">Email</label>
          <input type="email" id="email" name="email" value={email} onChange={e => setEmail(e.target.value)} required />
          <label htmlFor="message">Message</label>
          <textarea id="message" name="message" value={message} onChange={e => setMessage(e.target.value)} required></textarea>
          <button type="submit" className="form__button">Send</button>
          {formMessage && <p className="form__message" role="alert">{formMessage}</p>}
        </form>
      </section>
    </div>
  );
};

export default App;
