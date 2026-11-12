import React, { useState } from 'react';
import { projects, services } from './data';
import './index.css';

const App = () => {
  const [activeCategory, setActiveCategory] = useState('All');
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(false);

  const handleCategoryChange = (category) => setActiveCategory(category);

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) {
      setFormError('All fields are required.');
      return;
    }
    setFormError(null);
    setFormSuccess(true);
    setFormData({ name: '', email: '', message: '' });
  };

  const filteredProjects = projects.filter(project => activeCategory === 'All' || project.category === activeCategory);

  return (
    <div className="app">
      <header className="header">
        <h1>Sara Malik</h1>
        <p>Professional Photographer</p>
        <nav>
          <button onClick={() => setActiveCategory('All')}>All</button>
          <button onClick={() => setActiveCategory('Photography')}>Photography</button>
          <button onClick={() => setActiveCategory('Services')}>Services</button>
        </nav>
      </header>
      <main className="main">
        <section className="about">
          <h2>About</h2>
          <p>Welcome to my portfolio! I am Sara Malik, a professional photographer specializing in wedding, travel, product, portrait, event, and food photography.</p>
        </section>
        <section className="gallery">
          <h2>Gallery</h2>
          <div className="filter-buttons">
            {['All', 'Photography', 'Services'].map(category => (
              <button key={category} onClick={() => handleCategoryChange(category)}>{category}</button>
            ))}
          </div>
          <div className="project-grid">
            {filteredProjects.map(project => (
              <div key={project.id} className="project-card">
                <h3>{project.title}</h3>
                <p>{project.description}</p>
                <p>{project.tags.join(', ')}</p>
                <a href="#" target="_blank" rel="noopener noreferrer">View</a>
              </div>
            ))}
          </div>
        </section>
        <section className="services">
          <h2>Services</h2>
          <ul>
            {services.map(service => (
              <li key={service.id}>
                <h3>{service.title}</h3>
                <p>{service.description}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="contact">
          <h2>Contact</h2>
          <form onSubmit={handleSubmit}>
            <div>
              <label htmlFor="name">Name:</label>
              <input type="text" id="name" name="name" value={formData.name} onChange={handleInputChange} required />
            </div>
            <div>
              <label htmlFor="email">Email:</label>
              <input type="email" id="email" name="email" value={formData.email} onChange={handleInputChange} required />
            </div>
            <div>
              <label htmlFor="message">Message:</label>
              <textarea id="message" name="message" value={formData.message} onChange={handleInputChange} required></textarea>
            </div>
            {formError && <p role="alert" className="error">{formError}</p>}
            {formSuccess && <p role="alert" className="success">Thank you for your message!</p>}
            <button type="submit">Send</button>
          </form>
        </section>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Sara Malik. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
