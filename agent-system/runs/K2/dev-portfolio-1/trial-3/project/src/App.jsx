import React, { useState } from 'react';
import { projects, services } from './data';
import './index.css';

const App = () => {
  const [activeCategory, setActiveCategory] = useState('All');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleCategoryChange = (category) => {
    setActiveCategory(category);
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!name || !email || !message) {
      setError('All fields are required.');
      return;
    }
    setError('');
    setSuccess(true);
    setName('');
    setEmail('');
    setMessage('');
  };

  const filteredProjects = projects.filter((project) =>
    activeCategory === 'All' || project.category === activeCategory
  );

  return (
    <div className="app">
      <header className="header">
        <h1>Sara Malik</h1>
        <p>Professional Photographer</p>
      </header>
      <main className="main">
        <section className="about">
          <h2>About Me</h2>
          <p>Welcome to my portfolio! I am Sara Malik, a professional photographer specializing in wedding, landscape, street, family, event, and portrait photography.</p>
        </section>
        <section className="gallery">
          <h2>Gallery</h2>
          <div className="filter-buttons">
            {['All', ...new Set(projects.map(p => p.category))].map(category => (
              <button
                key={category}
                onClick={() => handleCategoryChange(category)}
                className={activeCategory === category ? 'active' : ''}
              >
                {category}
              </button>
            ))}
          </div>
          <div className="projects-grid">
            {filteredProjects.map(project => (
              <div key={project.id} className="project-card">
                <div className="project-image" style={{ backgroundImage: `linear-gradient(rgba(0,0,0,0.5), rgba(0,0,0,0.5)), url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2L2 22h20L12 2z"/></svg>')` }}></div>
                <h3>{project.title}</h3>
                <p>{project.description}</p>
                <p>{project.tags.join(', ')}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="services">
          <h2>Services</h2>
          <ul>
            {services.map(service => (
              <li key={service}>{service}</li>
            ))}
          </ul>
        </section>
        <section className="contact">
          <h2>Contact</h2>
          <form onSubmit={handleFormSubmit}>
            <div>
              <label htmlFor="name">Name</label>
              <input
                type="text"
                id="name"
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="message">Message</label>
              <textarea
                id="message"
                value={message}
                onChange={e => setMessage(e.target.value)}
                required
              ></textarea>
            </div>
            {error && <p role="alert" className="error">{error}</p>}
            {success && <p role="alert" className="success">Thank you for your message!</p>}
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
