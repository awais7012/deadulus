import React, { useState } from 'react';
import './App.css';

function App() {
  const [projects, setProjects] = useState([
    { id: 1, name: 'Project A', category: 'Nature', image: '/images/project-a.jpg' },
    { id: 2, name: 'Project B', category: 'City', image: '/images/project-b.jpg' },
    { id: 3, name: 'Project C', category: 'Portrait', image: '/images/project-c.jpg' },
    { id: 4, name: 'Project D', category: 'Nature', image: '/images/project-d.jpg' },
    { id: 5, name: 'Project E', category: 'City', image: '/images/project-e.jpg' },
    { id: 6, name: 'Project F', category: 'Portrait', image: '/images/project-f.jpg' },
  ]);
  const [selectedCategory, setSelectedCategory] = useState('All');

  const filteredProjects = selectedCategory === 'All' ? projects : projects.filter(project => project.category === selectedCategory);

  return (
    <div className="App">
      <header className="hero">
        <h1>Sara Malik</h1>
        <p>Photography</p>
      </header>
      <section className="about">
        <h2>About</h2>
        <p>Welcome to my portfolio! I am Sara Malik, a freelance photographer specializing in capturing the beauty of nature, cityscapes, and portraits.</p>
      </section>
      <section className="gallery">
        <h2>Gallery</h2>
        <div className="category-filter">
          {['All', 'Nature', 'City', 'Portrait'].map(category => (
            <button key={category} onClick={() => setSelectedCategory(category)}>{category}</button>
          ))}
        </div>
        <div className="projects">
          {filteredProjects.map(project => (
            <div key={project.id} className="project">
              <img src={project.image} alt={project.name} />
              <h3>{project.name}</h3>
              <p>{project.category}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="services">
        <h2>Services</h2>
        <ul>
          <li>Nature Photography</li>
          <li>City Photography</li>
          <li>Portrait Photography</li>
          <li>Event Photography</li>
          <li>Commercial Photography</li>
        </ul>
      </section>
      <section className="contact">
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
    </div>
  );
}

export default App;
