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
    if (!email.trim()) {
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
        <p>Your personalized meal planning solution</p>
        <button className="cta-button" onClick={() => setIsMenuOpen(!isMenuOpen)}>
          Sign Up
        </button>
      </header>
      <section className="hero" id="features">
        <h2>Why PlateWise?</h2>
        <p>Effortlessly plan your meals with our user-friendly interface and diverse recipe library.</p>
        <button className="cta-button" onClick={() => setIsMenuOpen(!isMenuOpen)}>
          Get Started
        </button>
      </section>
      <section className="features">
        <h2>Features</h2>
        <div className="feature-grid">
          <div className="feature">
            <span>🚀</span>
            <h3>Customizable Recipes</h3>
            <p>Choose from thousands of recipes and customize them to your liking.</p>
          </div>
          <div className="feature">
            <span>📅</span>
            <h3>Meal Planning</h3>
            <p>Create personalized meal plans for the week with just a few clicks.</p>
          </div>
          <div className="feature">
            <span>👥</span>
            <h3>Share with Family</h3>
            <p>Share your meal plans with family and friends for easy meal prep.</p>
          </div>
          <div className="feature">
            <span>📈</span>
            <h3>Analytics</h3>
            <p>Track your progress and see insights to help you make healthier choices.</p>
          </div>
          <div className="feature">
            <span>📱</span>
            <h3>Mobile Access</h3>
            <p>Access your meal plans on the go with our mobile app.</p>
          </div>
          <div className="feature">
            <span>💰</span>
            <h3>Flexible Pricing</h3>
            <p>Choose from three plans to fit your budget and needs.</p>
          </div>
        </div>
      </section>
      <section className="how-it-works" id="how-it-works">
        <h2>How It Works</h2>
        <ol>
          <li>Sign up for a PlateWise account.</li>
          <li>Create a meal plan with your favorite recipes.</li>
          <li>Customize your meal plan to fit your schedule and dietary needs.</li>
          <li>Enjoy your delicious, healthy meals!</li>
        </ol>
      </section>
      <section className="pricing" id="pricing">
        <h2>Pricing</h2>
        <div className="pricing-grid">
          <div className="pricing-card">
            <h3>Basic</h3>
            <p>50 recipes, 5 meal plans per month</p>
            <p className="price">$9.99</p>
            <button className="cta-button" onClick={() => setIsMenuOpen(!isMenuOpen)}>
              Sign Up
            </button>
          </div>
          <div className="pricing-card">
            <h3>Premium</h3>
            <p>200 recipes, 20 meal plans per month</p>
            <p className="price">$19.99</p>
            <button className="cta-button" onClick={() => setIsMenuOpen(!isMenuOpen)}>
              Sign Up
            </button>
          </div>
          <div className="pricing-card">
            <h3>Ultimate</h3>
            <p>500 recipes, 50 meal plans per month</p>
            <p className="price">$29.99</p>
            <button className="cta-button" onClick={() => setIsMenuOpen(!isMenuOpen)}>
              Sign Up
            </button>
          </div>
        </div>
      </section>
      <section className="testimonials" id="testimonials">
        <h2>Testimonials</h2>
        <div className="testimonial-grid">
          {testimonials.map((t, index) => (
            <div className="testimonial" key={index}>
              <p>"{t.quote}"</p>
              <p>- {t.name}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="faq" id="faq">
        <h2>FAQ</h2>
        <div className="faq-grid">
          {faq.map((item, index) => (
            <div className="faq-item" key={index}>
              <button className="faq-question" onClick={() => handleFaqToggle(index)}>
                {item.question}
              </button>
              {item.open && <p className="faq-answer">{item.answer}</p>}
            </div>
          ))}
        </div>
      </section>
      <section className="signup" id="signup">
        <h2>Sign Up</h2>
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

export default App;
