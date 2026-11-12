import React, { useState } from 'react';
import { projects, services } from './data';
import './index.css';

const App = () => {
  const [activeCategory, setActiveCategory] = useState('All');

  const filteredProjects = projects.filter(project => activeCategory === 'All' || project.category === activeCategory);

  return (
    <div className="App">
      <header className="header">
        <h1>Sara Malik</h1>
        <p>Freelance Photographer</p>
        <nav>
          <ul>
            <li><a href="#about">About</a></li>
            <li><a href="#gallery">Gallery</a></li>
            <li><a href="#services">Services</a></li>
            <li><a href="#contact">Contact</a></li>
          </ul>
        </nav>
      </header>
      <section id="about" className="section">
        <h2>About</h2>
        <p>Welcome to my portfolio! I'm Sara Malik, a freelance photographer specializing in capturing life's moments through my lens.</p>
      </section>
      <section id="gallery" className="section">
        <h2>Gallery</h2>
        <div className="filter">
          {['All', ...new Set(projects.map(project => project.category))].map(category => (
            <button key={category} onClick={() => setActiveCategory(category)} className={category === activeCategory ? 'active' : ''}>
              {category}
            </button>
          ))}
        </div>
        <div className="gallery">
          {filteredProjects.map(project => (
            <div key={project.id} className="project">
              <h3>{project.title}</h3>
              <p>{project.description}</p>
              <p>{project.tags.join(', ')}</p>
            </div>
          ))}
        </div>
      </section>
      <section id="services" className="section">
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
      <section id="contact" className="section">
        <h2>Contact</h2>
        <form>
          <label htmlFor="name">Name:</label>
          <input type="text" id="name" name="name" required />
          <label htmlFor="email">Email:</label>
          <input type="email" id="email" name="email" required />
          <label htmlFor="message">Message:</label>
          <textarea id="message" name="message" required></textarea>
          <button type="submit">Send</button>
        </form>
      </section>
      <footer className="footer">
        <p>&copy; 2023 Sara Malik. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
