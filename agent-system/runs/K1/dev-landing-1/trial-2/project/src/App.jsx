import React, { useState } from 'react';
import { features, testimonials, pricing } from './data';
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
      setEmailError('Invalid email address');
    }
  };

  const handleEmailSubmit = (e) => {
    e.preventDefault();
    if (!emailError) {
      alert('Thank you for signing up!');
      setEmail('');
    }
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  return (
    <div className="App">
      <header className="header">
        <nav className="nav">
          <button className="menu-button" onClick={toggleMenu}>
            {isMenuOpen ? 'Close' : 'Menu'}
          </button>
          {isMenuOpen && (
            <ul className="nav-list">
              <li><a href="#features">Features</a></li>
              <li><a href="#how-it-works">How It Works</a></li>
              <li><a href="#pricing">Pricing</a></li>
              <li><a href="#testimonials">Testimonials</a></li>
              <li><a href="#faq">FAQ</a></li>
            </ul>
          )}
        </nav>
        <h1>PlateWise</h1>
        <button className="cta-button" onClick={() => alert('Sign up for PlateWise!')}>
          Get Started
        </button>
      </header>
      <section className="hero">
        <h2>Your Personalized Meal Planner</h2>
        <p>Eat healthy, save time, and enjoy delicious meals with PlateWise.</p>
        <button className="hero-button" onClick={() => alert('Sign up for PlateWise!')}>
          Sign Up Now
        </button>
      </section>
      <section className="features" id="features">
        <h2>Features</h2>
        <div className="feature-grid">
          {features.map((feature) => (
            <div key={feature.title} className="feature-card">
              <div className="feature-icon">{feature.icon}</div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="how-it-works" id="how-it-works">
        <h2>How It Works</h2>
        <ol>
          <li>Sign up and create your profile.</li>
          <li>Choose your meal plan and customize it.</li>
          <li>Receive weekly meal ideas and recipes.</li>
        </ol>
      </section>
      <section className="pricing" id="pricing">
        <h2>Pricing</h2>
        <div className="pricing-grid">
          {pricing.map((plan) => (
            <div key={plan.name} className="pricing-card">
              <h3>{plan.name}</h3>
              <p>${money(plan.price)}</p>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <button className="cta-button" onClick={() => alert('Sign up for PlateWise!')}>
                Sign Up Now
              </button>
            </div>
          ))}
        </div>
      </section>
      <section className="testimonials" id="testimonials">
        <h2>Testimonials</h2>
        <div className="testimonial-grid">
          {testimonials.map((testimonial) => (
            <div key={testimonial.name} className="testimonial-card">
              <p>{testimonial.quote}</p>
              <cite>{testimonial.name}</cite>
            </div>
          ))}
        </div>
      </section>
      <section className="faq" id="faq">
        <h2>FAQ</h2>
        <div className="faq-grid">
          <div className="faq-item">
            <h3>What is PlateWise?</h3>
            <p>PlateWise is a meal planning app that helps you create personalized meal plans, get recipe suggestions, and save time.</p>
          </div>
          <div className="faq-item">
            <h3>How does it work?</h3>
            <p>Sign up and create your profile. Choose your meal plan and customize it. Receive weekly meal ideas and recipes.</p>
          </div>
          <div className="faq-item">
            <h3>What are the pricing plans?</h3>
            <p>PlateWise offers three plans: Basic, Pro, and Premium. Each plan includes different features and pricing.</p>
          </div>
        </div>
      </section>
      <section className="signup">
        <h2>Sign Up for PlateWise</h2>
        <form onSubmit={handleEmailSubmit}>
          <label htmlFor="email">Email:</label>
          <input
            type="email"
            id="email"
            value={email}
            onChange={handleEmailChange}
            onBlur={handleEmailBlur}
            required
          />
          {emailError && <p role="alert" className="error">{emailError}</p>}
          <button type="submit" className="cta-button">
            Sign Up
          </button>
        </form>
      </section>
      <footer className="footer">
        <p>&copy; 2023 PlateWise. All rights reserved.</p>
      </footer>
    </div>
  );
};

const money = (n) => '$' + Number(n ?? 0).toFixed(2);

export default App;
