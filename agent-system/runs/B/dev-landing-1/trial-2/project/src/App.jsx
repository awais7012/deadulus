import React, { useState } from 'react';
import './App.css';

function App() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const handleEmailChange = (e) => {
    setEmail(e.target.value);
    setError('');
  };

  const handleEmailSubmit = (e) => {
    e.preventDefault();
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
    } else {
      // Handle email submission
      alert('Thank you for signing up!');
      setEmail('');
    }
  };

  return (
    <div className="App">
      <header className="hero">
        <h1>Eat Well, Stay Healthy</h1>
        <p>Your personal meal planner</p>
        <button className="cta-button" onClick={() => alert('Sign up now!')}>
          Get Started
        </button>
      </header>
      <section className="features">
        <h2>Why PlateWise?</h2>
        <ul>
          <li>Custom meal plans</li>
          <li>Healthy recipes</li>
          <li>Weekly grocery list</li>
        </ul>
      </section>
      <section className="how-it-works">
        <h2>How It Works</h2>
        <ol>
          <li>Set your dietary preferences</li>
          <li>Choose your meal plan</li>
          <li>Receive your grocery list</li>
        </ol>
      </section>
      <section className="pricing">
        <h2>Pricing</h2>
        <div className="plans">
          <div className="plan">
            <h3>Basic</h3>
            <p>$5/month</p>
            <ul>
              <li>1 meal plan</li>
              <li>1 grocery list</li>
            </ul>
          </div>
          <div className="plan">
            <h3>Pro</h3>
            <p>$10/month</p>
            <ul>
              <li>3 meal plans</li>
              <li>3 grocery lists</li>
            </ul>
          </div>
          <div className="plan">
            <h3>Premium</h3>
            <p>$15/month</p>
            <ul>
              <li>5 meal plans</li>
              <li>5 grocery lists</li>
            </ul>
          </div>
        </div>
      </section>
      <section className="testimonials">
        <h2>What Our Customers Say</h2>
        <blockquote>
          "PlateWise has made meal planning a breeze. Thank you!"
          <footer>- Jane Doe</footer>
        </blockquote>
      </section>
      <section className="faq">
        <h2>FAQ</h2>
        <details>
          <summary>What is PlateWise?</summary>
          <p>PlateWise is a meal planning app that helps you create healthy, balanced meals.</p>
        </details>
        <details>
          <summary>How do I sign up?</summary>
          <p>Sign up by clicking the "Get Started" button and entering your email address.</p>
        </details>
      </section>
      <section className="signup">
        <h2>Sign Up for Free</h2>
        <form onSubmit={handleEmailSubmit}>
          <input
            type="email"
            value={email}
            onChange={handleEmailChange}
            placeholder="Enter your email"
          />
          {error && <p className="error">{error}</p>}
          <button type="submit">Sign Up</button>
        </form>
      </section>
    </div>
  );
}

export default App;
