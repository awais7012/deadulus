import React, { useState } from 'react';
import { testimonials, faq } from './data';
import './index.css';

const App = () => {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleEmailChange = (e) => {
    setEmail(e.target.value);
    setEmailError('');
  };

  const handleEmailBlur = () => {
    if (!email) {
      setEmailError('Email is required');
    } else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setEmailError('Invalid email format');
    }
  };

  const handleEmailSubmit = (e) => {
    e.preventDefault();
    if (email && /[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      alert('Thank you for signing up!');
      setEmail('');
    }
  };

  const handleFaqToggle = (index) => {
    const newFaq = faq.map((item, i) => (i === index ? { ...item, open: !item.open } : item));
    setFaq(newFaq);
  };

  return (
    <div className="app">
      <header className="header">
        <nav className="nav">
          <button className="menu-button" onClick={() => setIsMenuOpen(!isMenuOpen)}>
            {isMenuOpen ? 'Close' : 'Menu'}
          </button>
          <ul className="nav-list" style={{ display: isMenuOpen ? 'block' : 'none' }}>
            <li><a href="#hero">Home</a></li>
            <li><a href="#features">Features</a></li>
            <li><a href="#how-it-works">How It Works</a></li>
            <li><a href="#pricing">Pricing</a></li>
            <li><a href="#testimonials">Testimonials</a></li>
            <li><a href="#faq">FAQ</a></li>
          </ul>
        </nav>
        <div className="header-content">
          <h1>PlateWise</h1>
          <p>Your personal meal planner</p>
          <button className="cta-button" onClick={() => alert('Sign up form opens here')}>Sign Up</button>
        </div>
      </header>
      <section id="hero" className="hero">
        <h2>Effortlessly plan your meals</h2>
        <p>With PlateWise, you can easily create meal plans based on your ingredients and preferences.</p>
        <button className="cta-button" onClick={() => alert('Sign up form opens here')}>Get Started</button>
      </section>
      <section id="features" className="features">
        <h2>Key Features</h2>
        <div className="feature-grid">
          <div className="feature">
            <span>🚀</span>
            <h3>Quick Recipes</h3>
            <p>Find recipes based on your ingredients.</p>
          </div>
          <div className="feature">
            <span>📅</span>
            <h3>Weekly Planner</h3>
            <p>Create a weekly meal plan with ease.</p>
          </div>
          <div className="feature">
            <span>🥗</span>
            <h3>Customizable</h3>
            <p>Customize recipes to fit your taste.</p>
          </div>
        </div>
      </section>
      <section id="how-it-works" className="how-it-works">
        <h2>How It Works</h2>
        <ol>
          <li>Log in to your account.</li>
          <li>Enter your ingredients and preferences.</li>
          <li>PlateWise suggests recipes for you.</li>
        </ol>
      </section>
      <section id="pricing" className="pricing">
        <h2>Pricing</h2>
        <div className="pricing-grid">
          <div className="pricing-card">
            <h3>Basic</h3>
            <p>Free</p>
            <ul>
              <li>10 recipes per week</li>
              <li>Basic meal planner</li>
              <li>Access to recipes</li>
            </ul>
            <button className="cta-button">Sign Up</button>
          </div>
          <div className="pricing-card">
            <h3>Premium</h3>
            <p>$10/month</p>
            <ul>
              <li>Unlimited recipes</li>
              <li>Advanced meal planner</li>
              <li>Customizable recipes</li>
              <li>Priority support</li>
            </ul>
            <button className="cta-button">Sign Up</button>
          </div>
          <div className="pricing-card">
            <h3>Ultimate</h3>
            <p>$20/month</p>
            <ul>
              <li>Unlimited recipes</li>
              <li>Advanced meal planner</li>
              <li>Customizable recipes</li>
              <li>Priority support</li>
              <li>Exclusive recipes</li>
            </ul>
            <button className="cta-button">Sign Up</button>
          </div>
        </div>
      </section>
      <section id="testimonials" className="testimonials">
        <h2>Testimonials</h2>
        <div className="testimonial-grid">
          {testimonials.map((t, index) => (
            <div key={index} className="testimonial">
              <p>{t.quote}</p>
              <cite>{t.name}</cite>
            </div>
          ))}
        </div>
      </section>
      <section id="faq" className="faq">
        <h2>FAQ</h2>
        <div className="faq-grid">
          {faq.map((item, index) => (
            <div key={index} className="faq-item">
              <button onClick={() => handleFaqToggle(index)}>
                {item.open ? '−' : '+'} {item.question}
              </button>
              {item.open && <p>{item.answer}</p>}
            </div>
          ))}
        </div>
      </section>
      <section id="signup" className="signup">
        <h2>Sign Up</h2>
        <form onSubmit={handleEmailSubmit}>
          <label htmlFor="email">Email</label>
          <input type="email" id="email" value={email} onChange={handleEmailChange} onBlur={handleEmailBlur} required />
          {emailError && <p role="alert">{emailError}</p>}
          <button type="submit" className="cta-button">Sign Up</button>
        </form>
      </section>
      <footer className="footer">
        <p>&copy; 2023 PlateWise. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
