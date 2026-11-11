import React, { useState } from 'react';
import './App.css';

function App() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');

  const validateEmail = (email) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address.');
    } else {
      setEmailError('');
      alert('Thank you for signing up!');
      setEmail('');
    }
  };

  return (
    <div className="App">
      <header className="hero">
        <h1>Eat Smart, Eat Easy with PlateWise</h1>
        <p>Plan your meals, save time, and eat healthier.</p>
        <button className="cta">Get Started</button>
      </header>
      <section className="features">
        <h2>Why Choose PlateWise?</h2>
        <ul>
          <li>Customizable meal plans</li>
          <li>Weekly grocery lists</li>
          <li>Healthy recipes</li>
        </ul>
      </section>
      <section className="how-it-works">
        <h2>How It Works</h2>
        <ol>
          <li>Select your dietary preferences</li>
          <li>Choose your meal plan</li>
          <li>Receive your grocery list and recipes</li>
        </ol>
      </section>
      <section className="pricing">
        <h2>Pricing</h2>
        <div className="plans">
          <div className="plan">
            <h3>Basic</h3>
            <p>$5/month</p>
            <ul>
              <li>1 meal plan per week</li>
              <li>Basic recipes</li>
            </ul>
          </div>
          <div className="plan">
            <h3>Pro</h3>
            <p>$10/month</p>
            <ul>
              <li>2 meal plans per week</li>
              <li>Advanced recipes</li>
              <li>Customizable plans</li>
            </ul>
          </div>
          <div className="plan">
            <h3>Premium</h3>
            <p>$15/month</p>
            <ul>
              <li>Unlimited meal plans</li>
              <li>Exclusive recipes</li>
              <li>Personalized meal plans</li>
            </ul>
          </div>
        </div>
      </section>
      <section className="testimonials">
        <h2>What Our Customers Say</h2>
        <blockquote>
          "PlateWise has made meal planning a breeze! I love the variety of recipes and the easy-to-follow grocery lists."
          <footer>- Jane Doe</footer>
        </blockquote>
      </section>
      <section className="faq">
        <h2>FAQ</h2>
        <details>
          <summary>What is PlateWise?</summary>
          <p>PlateWise is a meal planning app that helps you plan your meals, save time, and eat healthier.</p>
        </details>
        <details>
          <summary>How does it work?</summary>
          <p>Select your dietary preferences, choose your meal plan, and receive your grocery list and recipes.</p>
        </details>
        <details>
          <summary>What are the pricing plans?</summary>
          <p>PlateWise offers three pricing plans: Basic ($5/month), Pro ($10/month), and Premium ($15/month).</p>
        </details>
      </section>
      <section className="signup">
        <h2>Sign Up for Free</h2>
        <form onSubmit={handleSubmit}>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            required
          />
          {emailError && <p className="error">{emailError}</p>}
          <button type="submit">Sign Up</button>
        </form>
      </section>
    </div>
  );
}

export default App;
