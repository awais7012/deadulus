import React, { useState } from 'react';
import { projects, services } from './data';
import './index.css';

const App = () => {
  const [activeCategory, setActiveCategory] = useState('All');
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(false);

  const handleCategoryChange = (category) => {
    setActiveCategory(category);
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const { name, email, message } = formData;
    if (!name || !email || !message) {
      setFormError('All fields are required.');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    setFormError(null);
    setFormSuccess(true);
    setFormData({ name: '', email: '', message: '' });
  };

  const filteredProjects = projects.filter(
    (project) => activeCategory === 'All' || project.category === activeCategory
  );

  return (
    <div className="app">
      <header className="header">
        <h1>Sara Malik</h1>
        <h2>Freelance Photographer</h2>
        <nav>
          <button onClick={() => setActiveCategory('All')}>All</button>
          {services.map((service) => (
            <button key={service} onClick={() => handleCategoryChange(service)}>
              {service}
            </button>
          ))}
        </nav>
      </header>
      <main className="main">
        <section className="about">
          <h2>About</h2>
          <p>Welcome to my portfolio. I am Sara Malik, a freelance photographer specializing in capturing life's moments.</p>
        </section>
        <section className="gallery">
          <h2>Gallery</h2>
          <div className="project-grid">
            {filteredProjects.map((project) => (
              <div key={project.id} className="project-card">
                <div className="project-image" style={{ backgroundImage: `url(${project.image})` }}></div>
                <h3>{project.title}</h3>
                <p>{project.description}</p>
                <p>{project.tags.join(', ')}</p>
                <a href={`#${project.id}`}>View</a>
              </div>
            ))}
          </div>
        </section>
        <section className="services">
          <h2>Services</h2>
          <ul>
            {services.map((service) => (
              <li key={service}>{service}</li>
            ))}
          </ul>
        </section>
        <section className="contact">
          <h2>Contact</h2>
          <form onSubmit={handleSubmit}>
            <label htmlFor="name">Name:</label>
            <input type="text" id="name" name="name" value={formData.name} onChange={handleInputChange} required />
            <label htmlFor="email">Email:</label>
            <input type="email" id="email" name="email" value={formData.email} onChange={handleInputChange} required />
            <label htmlFor="message">Message:</label>
            <textarea id="message" name="message" value={formData.message} onChange={handleInputChange} required></textarea>
            {formError && <p role="alert">{formError}</p>}
            <button type="submit">Send</button>
          </form>
          {formSuccess && <p>Thank you for your message!</p>}
        </section>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Sara Malik. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
