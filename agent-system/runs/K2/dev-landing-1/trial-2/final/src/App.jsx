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
      setEmailError('Invalid email address');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!emailError) {
      setEmail('');
      alert('Thank you for signing up!');
    }
  };

  const handleFaqToggle = (index) => {
    setFaq((prev) => prev.map((item, i) => (i === index ? { ...item, isOpen: !item.isOpen } : item)));
  };

  const money = (n) => '$' + Number(n ?? 0).toFixed(2);

  return (
    <div className="App">
      <header className="header">
        <nav className="nav">
          <button className="menu-button" onClick={() => setIsMenuOpen(!isMenuOpen)}>
            Menu
          </button>
          <ul className="nav-list" style={{ display: isMenuOpen ? 'block' : 'none' }}>
            <li><a href="#features">Features</a></li>
            <li><a href="#how-it-works">How It Works</a></li>
            <li><a href="#pricing">Pricing</a></li>
            <li><a href="#testimonials">Testimonials</a></li>
            <li><a href="#faq">FAQ</a></li>
          </ul>
        </nav>
        <button className="cta-button" onClick={() => setIsMenuOpen(!isMenuOpen)}>
          Sign Up
        </button>
      </header>
      <main className="main">
        <section className="hero" id="hero">
          <h1>PlateWise</h1>
          <p>Your personal meal planner</p>
          <button className="cta-button" onClick={() => setIsMenuOpen(!isMenuOpen)}>
            Get Started
          </button>
        </section>
        <section className="features" id="features">
          <h2>Features</h2>
          <div className="feature-grid">
            <div className="feature">
              <span>🍽️</span>
              <h3>Personalized Meal Plans</h3>
              <p>Create meal plans tailored to your taste and dietary needs.</p>
            </div>
            <div className="feature">
              <span>🛒</span>
              <h3>Ingredient Shopping List</h3>
              <p>Generate a shopping list based on your meal plans.</p>
            </div>
            <div className="feature">
              <span>📅</span>
              <h3>Meal Tracking</h3>
              <p>Track your meals and stay on top of your nutrition goals.</p>
            </div>
          </div>
        </section>
        <section className="how-it-works" id="how-it-works">
          <h2>How It Works</h2>
          <ol>
            <li>Sign up and create a profile.</li>
            <li>Choose your meal plans and ingredients.</li>
            <li>Track your meals and stay on top of your nutrition goals.</li>
          </ol>
        </section>
        <section className="pricing" id="pricing">
          <h2>Pricing</h2>
          <div className="pricing-grid">
            <div className="pricing-card">
              <h3>Basic</h3>
              <p>{money(5.99)}</p>
              <ul>
                <li>Basic meal plans</li>
                <li>Basic shopping list</li>
                <li>Basic meal tracking</li>
              </ul>
              <button className="cta-button">Sign Up</button>
            </div>
            <div className="pricing-card">
              <h3>Premium</h3>
              <p>{money(9.99)}</p>
              <ul>
                <li>All Basic features</li>
                <li>Advanced meal plans</li>
                <li>Advanced shopping list</li>
                <li>Advanced meal tracking</li>
              </ul>
              <button className="cta-button">Sign Up</button>
            </div>
            <div className="pricing-card">
              <h3>Ultimate</h3>
              <p>{money(19.99)}</p>
              <ul>
                <li>All Premium features</li>
                <li>Customizable meal plans</li>
                <li>Customizable shopping list</li>
                <li>Customizable meal tracking</li>
              </ul>
              <button className="cta-button">Sign Up</button>
            </div>
          </div>
        </section>
        <section className="testimonials" id="testimonials">
          <h2>Testimonials</h2>
          <div className="testimonial-grid">
            {testimonials.map((t, index) => (
              <div key={index} className="testimonial">
                <p>{t.quote}</p>
                <p>- {t.name}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="faq" id="faq">
          <h2>FAQ</h2>
          <div className="faq-grid">
            {faq.map((q, index) => (
              <div key={index} className="faq-item">
                <button onClick={() => handleFaqToggle(index)}>
                  {q.question}
                  {q.isOpen ? ' - Close' : ' - Open'}
                </button>
                {q.isOpen && <p>{q.answer}</p>}
              </div>
            ))}
          </div>
        </section>
        <section className="signup" id="signup">
          <h2>Sign Up</h2>
          <form onSubmit={handleSubmit}>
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
            <button type="submit" className="cta-button">
              Sign Up
            </button>
          </form>
        </section>
      </main>
      <footer className="footer">
        <p>&copy; 2023 PlateWise. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
