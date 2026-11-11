import React from 'react';
import { useState } from 'react';
import './Gallery.css';

const projects = [
  { id: 1, name: 'Wedding', category: 'Weddings', image: '/src/assets/wedding.jpg' },
  { id: 2, name: 'Portrait', category: 'Portraits', image: '/src/assets/portrait.jpg' },
  { id: 3, name: 'Event', category: 'Events', image: '/src/assets/event.jpg' },
  { id: 4, name: 'Nature', category: 'Nature', image: '/src/assets/nature.jpg' },
  { id: 5, name: 'Street', category: 'Street', image: '/src/assets/street.jpg' },
  { id: 6, name: 'Travel', category: 'Travel', image: '/src/assets/travel.jpg' },
];

function Gallery() {
  const [filter, setFilter] = useState('All');

  const filteredProjects = projects.filter(project => filter === 'All' || project.category === filter);

  return (
    <div className="gallery">
      <h2>Gallery</h2>
      <div className="filter">
        <button onClick={() => setFilter('All')}>All</button>
        <button onClick={() => setFilter('Weddings')}>Weddings</button>
        <button onClick={() => setFilter('Portraits')}>Portraits</button>
        <button onClick={() => setFilter('Events')}>Events</button>
        <button onClick={() => setFilter('Nature')}>Nature</button>
        <button onClick={() => setFilter('Street')}>Street</button>
        <button onClick={() => setFilter('Travel')}>Travel</button>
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
    </div>
  );
}

export default Gallery;
