import React, { useState } from 'react';
import { features, testimonials, pricing } from './data';
import './index.css';

function App() {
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
            <ul className="menu">
              <li><a href="#features">Features</a></li>
              <li><a href="#how-it-works">How It Works</a></li>
              <li><a href="#pricing">Pricing</a></li>
              <li><a href="#testimonials">Testimonials</a></li>
              <li><a href="#faq">FAQ</a></li>
            </ul>
          )}
        </nav>
        <h1>PlateWise</h1>
        <p>Your personal meal planner</p>
        <button className="cta-button" onClick={() => alert('Sign up now!')}>Sign Up Now</button>
      </header>
      <section className="hero" id="features">
        <h2>Why PlateWise?</h2>
        <div className="features-grid">
          {features.map((feature) => (
            <div key={feature.title} className="feature">
              <span className="icon">{feature.icon}</span>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="how-it-works" id="how-it-works">
        <h2>How It Works</h2>
        <ol>
          <li>Choose your plan and start planning your meals.</li>
          <li>Select recipes and ingredients from our library.</li>
          <li>Receive your meal plans via email or download them to your device.</li>
        </ol>
      </section>
      <section className="pricing" id="pricing">
        <h2>Pricing</h2>
        <div className="pricing-grid">
          {pricing.map((plan) => (
            <div key={plan.name} className="pricing-card">
              <h3>{plan.name}</h3>
              <p className="price">${money(plan.price)}</p>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <button className="cta-button" onClick={() => alert('Sign up now!')}>Sign Up Now</button>
            </div>
          ))}
        </div>
      </section>
      <section className="testimonials" id="testimonials">
        <h2>Testimonials</h2>
        <div className="testimonials-grid">
          {testimonials.map((testimonial) => (
            <div key={testimonial.name} className="testimonial">
              <p>{testimonial.quote}</p>
              <cite>{testimonial.name}</cite>
            </div>
          ))}
        </div>
      </section>
      <section className="faq" id="faq">
        <h2>FAQ</h2>
        <dl>
          <dt>What is PlateWise?</dt>
          <dd>PlateWise is a meal planning app that helps you create healthy, affordable meals with ease.</dd>
          <dt>How does it work?</dt>
          <dd>Select recipes and ingredients from our library, and we'll send you your meal plans via email or download them to your device.</dd>
          <dt>What are the pricing plans?</dt>
          <dd>PlateWise offers three plans: Basic, Premium, and Pro. Each plan includes different features and meal plans.</dd>
          <dt>Do I need a subscription?</dt>
          <dd>No, you can use PlateWise for free. However, some features may require a subscription.</dd>
        </dl>
      </section>
      <section className="signup" id="signup">
        <h2>Sign Up for Free</h2>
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
          {emailError && <p role="alert">{emailError}</p>}
          <button type="submit" className="cta-button">Sign Up</button>
        </form>
      </section>
      <footer className="footer">
        <p>&copy; 2023 PlateWise. All rights reserved.</p>
      </footer>
    </div>
  );
}

const money = (n) => '$' + Number(n ?? 0).toFixed(2);

export default App;
