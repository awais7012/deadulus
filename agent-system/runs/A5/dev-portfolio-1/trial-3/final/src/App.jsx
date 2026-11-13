import React, { useState } from 'react';
import './index.css';

const App = () => {
  const [projects, setProjects] = useState([
    { id: 1, title: 'Wedding Photography', description: 'Capturing the essence of love.', tags: ['Wedding', 'Photography'], category: 'Photography' },
    { id: 2, title: 'Travel Photography', description: 'Exploring the world through my lens.', tags: ['Travel', 'Photography'], category: 'Photography' },
    { id: 3, title: 'Product Photography', description: 'Bringing products to life.', tags: ['Product', 'Photography'], category: 'Photography' },
    { id: 4, title: 'Portrait Photography', description: 'Capturing individual beauty.', tags: ['Portrait', 'Photography'], category: 'Photography' },
    { id: 5, title: 'Event Photography', description: 'Documenting special moments.', tags: ['Event', 'Photography'], category: 'Photography' },
    { id: 6, title: 'Food Photography', description: 'Presenting delicious dishes.', tags: ['Food', 'Photography'], category: 'Photography' },
  ]);

  const [filter, setFilter] = useState('All');

  const handleFilterChange = (event) => {
    setFilter(event.target.value);
  };

  const filteredProjects = projects.filter(project => filter === 'All' || project.category === filter);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    message: '',
  });

  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);

  const handleChange = (event) => {
    setFormData({
      ...formData,
      [event.target.name]: event.target.value,
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!formData.name || !formData.email || !formData.message) {
      setFormError('All fields are required.');
      return;
    }

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(formData.email)) {
      setFormError('Please enter a valid email address.');
      return;
    }

    setFormSuccess('Thank you for your message!');
    setFormData({
      name: '',
      email: '',
      message: '',
    });
  };

  return (
    <div className="container">
      <header>
        <h1>Sara Malik</h1>
        <h2>Freelance Photographer</h2>
        <button className="primary">Hire Me</button>
        <button className="primary">View Portfolio</button>
      </header>

      <section>
        <h2>About</h2>
        <p>Welcome to my portfolio! I'm Sara Malik, a freelance photographer specializing in capturing life's moments through my lens. With a passion for travel, food, and portrait photography, I bring a unique perspective to every project.</p>
      </section>

      <section>
        <h2>Portfolio</h2>
        <div className="filter">
          <button onClick={() => setFilter('All')} className={filter === 'All' ? 'active' : ''}>All</button>
          <button onClick={() => setFilter('Photography')} className={filter === 'Photography' ? 'active' : ''}>Photography</button>
          <button onClick={() => setFilter('Product')} className={filter === 'Product' ? 'active' : ''}>Product</button>
          <button onClick={() => setFilter('Portrait')} className={filter === 'Portrait' ? 'active' : ''}>Portrait</button>
          <button onClick={() => setFilter('Event')} className={filter === 'Event' ? 'active' : ''}>Event</button>
          <button onClick={() => setFilter('Food')} className={filter === 'Food' ? 'active' : ''}>Food</button>
        </div>
        <div className="grid">
          {filteredProjects.map(project => (
            <div key={project.id} className="card">
              <img src={`https://via.placeholder.com/300?text=${project.title}`} alt={project.title} />
              <div className="card-content">
                <h3 className="card-title">{project.title}</h3>
                <p className="card-description">{project.description}</p>
                <div className="card-tags">
                  {project.tags.map(tag => (
                    <span key={tag} className="card-tag">{tag}</span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>Services</h2>
        <ul>
          <li>Wedding Photography</li>
          <li>Travel Photography</li>
          <li>Product Photography</li>
          <li>Portrait Photography</li>
          <li>Event Photography</li>
          <li>Food Photography</li>
        </ul>
      </section>

      <section>
        <h2>Contact</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="name">Name</label>
            <input type="text" id="name" name="name" value={formData.name} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input type="email" id="email" name="email" value={formData.email} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label htmlFor="message">Message</label>
            <textarea id="message" name="message" value={formData.message} onChange={handleChange} required></textarea>
          </div>
          {formError && <div role="alert" className="error">{formError}</div>}
          {formSuccess && <div role="alert" className="success">{formSuccess}</div>}
          <button type="submit" className="primary">Send Message</button>
        </form>
      </section>

      <footer>
        <p>&copy; 2023 Sara Malik. All rights reserved.</p>
        <a href="mailto:sara.malik@example.com">sara.malik@example.com</a>
        <a href="https://www.linkedin.com/in/saramalik/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <a href="https://www.instagram.com/saramalik/" target="_blank" rel="noopener noreferrer">Instagram</a>
      </footer>
    </div>
  );
};

export default App;
