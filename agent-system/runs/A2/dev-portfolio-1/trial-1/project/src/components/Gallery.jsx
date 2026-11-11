import React, { useState } from 'react';
import { projects } from '../data';

const Gallery = () => {
  const [filter, setFilter] = useState('all');

  const filteredProjects = projects.filter(
    project => filter === 'all' || project.category === filter
  );

  return (
    <section id="gallery" className="gallery">
      <div className="container">
        <h2>Portfolio</h2>
        <div className="filter-buttons">
          <button onClick={() => setFilter('all')} className={filter === 'all' ? 'active' : ''}>All</button>
          <button onClick={() => setFilter('Weddings')} className={filter === 'Weddings' ? 'active' : ''}>Weddings</button>
          <button onClick={() => setFilter('Portraits')} className={filter === 'Portraits' ? 'active' : ''}>Portraits</button>
          <button onClick={() => setFilter('Events')} className={filter === 'Events' ? 'active' : ''}>Events</button>
          <button onClick={() => setFilter('Travel')} className={filter === 'Travel' ? 'active' : ''}>Travel</button>
          <button onClick={() => setFilter('Fashion')} className={filter === 'Fashion' ? 'active' : ''}>Fashion</button>
          <button onClick={() => setFilter('Food')} className={filter === 'Food' ? 'active' : ''}>Food</button>
        </div>
        <div className="project-grid">
          {filteredProjects.map(project => (
            <div key={project.id} className="card">
              <img src={project.image} alt={project.title} />
              <div className="card-content">
                <h3 className="card-title">{project.title}</h3>
                <p className="card-description">{project.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Gallery;
