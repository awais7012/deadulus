import React, { useState } from 'react';
import './index.css';

const App = () => {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const [showFAQ, setShowFAQ] = useState(false);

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

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!emailError) {
      setShowSuccess(true);
      setEmail('');
    }
  };

  return (
    <div className="container">
      <header>
        <h1>PlateWise</h1>
        <button className="primary">Sign Up</button>
      </header>
      <main>
        <section className="hero">
          <h2>Meal planning made easy</h2>
          <p>Plan your meals, save time, and eat healthier.</p>
          <button className="primary" onClick={() => setShowSuccess(true)}>
            Get Started
          </button>
        </section>
        <section className="features">
          <h2>Features</h2>
          <div className="grid">
            <div className="card">
              <span>🥗</span>
              <h3>Meal Ideas</h3>
              <p>Get daily meal ideas tailored to your taste.</p>
            </div>
            <div className="card">
              <span>🕒</span>
              <h3>Time-Saving</h3>
              <p>Save time by planning meals in advance.</p>
            </div>
            <div className="card">
              <span>🍎</span>
              <h3>Healthy Eating</h3>
              <p>Eat healthier with balanced meal plans.</p>
            </div>
          </div>
        </section>
        <section className="how-it-works">
          <h2>How It Works</h2>
          <ol>
            <li>Sign up and create an account.</li>
            <li>Choose your meal plan and customize it.</li>
            <li>Receive your meal ideas and grocery list.</li>
          </ol>
        </section>
        <section className="pricing">
          <h2>Pricing</h2>
          <div className="grid">
            <div className="card">
              <h3>Basic</h3>
              <p>$5/month</p>
              <ul>
                <li>1 meal plan</li>
                <li>Basic customization</li>
                <li>Ad-free experience</li>
              </ul>
            </div>
            <div className="card">
              <h3>Pro</h3>
              <p>$10/month</p>
              <ul>
                <li>3 meal plans</li>
                <li>Advanced customization</li>
                <li>Priority support</li>
              </ul>
            </div>
            <div className="card">
              <h3>Enterprise</h3>
              <p>$20/month</p>
              <ul>
                <li>Custom meal plans</li>
                <li>Enterprise-level customization</li>
                <li>Dedicated support</li>
              </ul>
            </div>
          </div>
        </section>
        <section className="testimonials">
          <h2>Testimonials</h2>
          <p>"PlateWise has made meal planning a breeze. Highly recommend!"</p>
        </section>
        <section className="faq">
          <h2>FAQ</h2>
          <div className="accordion">
            <div className="accordion-header" onClick={() => setShowFAQ(!showFAQ)}>
              <h3>What is PlateWise?</h3>
            </div>
            <div className="accordion-content" style={{ maxHeight: showFAQ ? '1000px' : '0' }}>
              <p>PlateWise is a meal planning app that helps you plan your meals, save time, and eat healthier.</p>
            </div>
          </div>
          <div className="accordion">
            <div className="accordion-header" onClick={() => setShowFAQ(!showFAQ)}>
              <h3>How does it work?</h3>
            </div>
            <div className="accordion-content" style={{ maxHeight: showFAQ ? '1000px' : '0' }}>
              <p>Sign up and create an account. Choose your meal plan and customize it. Receive your meal ideas and grocery list.</p>
            </div>
          </div>
        </section>
        <section className="signup">
          <h2>Sign Up</h2>
          {showSuccess ? (
            <p className="success">Thank you for signing up!</p>
          ) : (
            <form onSubmit={handleSubmit}>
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
              <button className="primary">Sign Up</button>
            </form>
          )}
        </section>
      </main>
      <footer>
        <p>&copy; 2023 PlateWise. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
