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
      setEmail('');
      alert('Thank you for signing up!');
    }
  };

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);

  return (
    <div className="App">
      <header className="header">
        <div className="container">
          <h1>PlateWise</h1>
          <nav>
            <button onClick={toggleMenu}>
              {isMenuOpen ? 'Close' : 'Menu'}
            </button>
            {isMenuOpen && (
              <ul>
                <li><a href="#features">Features</a></li>
                <li><a href="#how-it-works">How It Works</a></li>
                <li><a href="#pricing">Pricing</a></li>
                <li><a href="#testimonials">Testimonials</a></li>
                <li><a href="#faq">FAQ</a></li>
              </ul>
            )}
          </nav>
          <button className="cta-button" onClick={() => alert('Sign up now!')}>
            Sign Up
          </button>
        </div>
      </header>
      <section className="hero" id="hero">
        <div className="container">
          <h2>Plan your meals with ease</h2>
          <p>Enjoy delicious, nutritious meals with PlateWise's easy-to-use meal planning app.</p>
          <button className="cta-button" onClick={() => alert('Sign up now!')}>
            Get Started
          </button>
        </div>
      </section>
      <section className="features" id="features">
        <div className="container">
          <h2>Features</h2>
          <div className="grid">
            {features.map((feature) => (
              <div key={feature.title} className="feature">
                <div className="icon">{feature.icon}</div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="how-it-works" id="how-it-works">
        <div className="container">
          <h2>How It Works</h2>
          <ol>
            <li>Choose your meal plan</li>
            <li>Receive recipes and ingredients</li>
            <li>Enjoy your meals</li>
          </ol>
        </div>
      </section>
      <section className="pricing" id="pricing">
        <div className="container">
          <h2>Pricing</h2>
          <div className="grid">
            {pricing.map((plan) => (
              <div key={plan.name} className="plan">
                <h3>{plan.name}</h3>
                <p>${plan.price.toFixed(2)}</p>
                <p>{plan.description}</p>
                <button className="cta-button" onClick={() => alert('Sign up now!')}>
                  Sign Up
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="testimonials" id="testimonials">
        <div className="container">
          <h2>Testimonials</h2>
          <div className="grid">
            {testimonials.map((testimonial) => (
              <div key={testimonial.name} className="testimonial">
                <p>{testimonial.quote}</p>
                <cite>{testimonial.name}</cite>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="faq" id="faq">
        <div className="container">
          <h2>FAQ</h2>
          <div className="accordion">
            <div className="accordion-item">
              <button>What is PlateWise?</button>
              <p>PlateWise is a meal planning app that helps you plan and prepare delicious, nutritious meals with ease.</p>
            </div>
            <div className="accordion-item">
              <button>How does it work?</button>
              <p>Choose your meal plan, receive recipes and ingredients, and enjoy your meals.</p>
            </div>
            <div className="accordion-item">
              <button>What are the pricing plans?</button>
              <p>PlateWise offers three pricing plans: Basic, Premium, and Pro.</p>
            </div>
          </div>
        </div>
      </section>
      <section className="signup" id="signup">
        <div className="container">
          <h2>Sign Up for Free</h2>
          <form onSubmit={handleEmailSubmit}>
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={handleEmailChange}
              onBlur={handleEmailBlur}
              required
            />
            {emailError && <p role="alert">{emailError}</p>}
            <button type="submit" className="cta-button">
              Sign Up
            </button>
          </form>
        </div>
      </section>
      <footer className="footer">
        <div className="container">
          <p>&copy; 2023 PlateWise. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default App;
