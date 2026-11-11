import React, { useState } from 'react';
import './App.css';

function App() {
  const [projects, setProjects] = useState([
    { id: 1, name: 'Project 1', category: 'Nature', image: '/images/project1.jpg' },
    { id: 2, name: 'Project 2', category: 'Urban', image: '/images/project2.jpg' },
    { id: 3, name: 'Project 3', category: 'Portrait', image: '/images/project3.jpg' },
    { id: 4, name: 'Project 4', category: 'Nature', image: '/images/project4.jpg' },
    { id: 5, name: 'Project 5', category: 'Urban', image: '/images/project5.jpg' },
    { id: 6, name: 'Project 6', category: 'Portrait', image: '/images/project6.jpg' },
  ]);
  const [filter, setFilter] = useState('All');

  const filteredProjects = projects.filter(project => filter === 'All' || project.category === filter);

  return (
    <div className="App">
      <header className="hero">
        <h1>Sara Malik</h1>
        <p>Professional Photographer</p>
      </header>
      <nav>
        <button onClick={() => setFilter('All')}>All</button>
        <button onClick={() => setFilter('Nature')}>Nature</button>
        <button onClick={() => setFilter('Urban')}>Urban</button>
        <button onClick={() => setFilter('Portrait')}>Portrait</button>
      </nav>
      <section className="gallery">
        {filteredProjects.map(project => (
          <div key={project.id} className="project">
            <img src={project.image} alt={project.name} />
            <h2>{project.name}</h2>
            <p>{project.category}</p>
          </div>
        ))}
      </section>
      <section className="services">
        <h2>Services</h2>
        <ul>
          <li>Wedding Photography</li>
          <li>Event Photography</li>
          <li>Portrait Photography</li>
          <li>Travel Photography</li>
        </ul>
      </section>
      <section className="contact">
        <h2>Contact</h2>
        <form>
          <label>
            Name:
            <input type="text" required />
          </label>
          <label>
            Email:
            <input type="email" required />
          </label>
          <label>
            Message:
            <textarea required></textarea>
          </label>
          <button type="submit">Send</button>
        </form>
      </section>
    </div>
  );
}

export default App;
