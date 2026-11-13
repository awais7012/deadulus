import React, { useState } from 'react';

function App() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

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
      setSuccessMessage('Thank you for signing up!');
      setEmail('');
    }
  };

  return (
    <div className="container">
      <div className="sticky-nav">
        <h1>PlateWise</h1>
        <button>Sign Up</button>
      </div>
      <div className="hero">
        <h1>Plan your meals with ease</h1>
        <p>Eat healthy, save time, and never worry about what to cook again.</p>
        <button onClick={() => {}}>Get Started</button>
      </div>
      <div className="features">
        <div>
          <h2>Healthy Recipes</h2>
          <p>Over 1000 healthy recipes to choose from.</p>
        </div>
        <div>
          <h2>Weekly Meal Plans</h2>
          <p>Customizable meal plans for the whole week.</p>
        </div>
        <div>
          <h2>Shopping List</h2>
          <p>Automatically generate a shopping list for your meals.</p>
        </div>
        <div>
          <h2>Integration</h2>
          <p>Integrations with popular grocery stores and delivery services.</p>
        </div>
        <div>
          <h2>Community</h2>
          <p>Join a community of like-minded food enthusiasts.</p>
        </div>
        <div>
          <h2>Personalized Recommendations</h2>
          <p>Get personalized meal recommendations based on your preferences.</p>
        </div>
      </div>
      <div className="how-it-works">
        <h2>How it works</h2>
        <ol>
          <li>Sign up and create your account.</li>
          <li>Choose your meal plan and customize it to your liking.</li>
          <li>Get your weekly meal plan and shopping list.</li>
        </ol>
      </div>
      <div className="pricing">
        <h2>Pricing</h2>
        <div>
          <h3>Basic</h3>
          <p>$5.99/month</p>
          <button>Sign Up</button>
        </div>
        <div>
          <h3>Pro</h3>
          <p>$9.99/month</p>
          <button>Sign Up</button>
        </div>
        <div>
          <h3>Premium</h3>
          <p>$19.99/month</p>
          <button>Sign Up</button>
        </div>
      </div>
      <div className="testimonials">
        <h2>Testimonials</h2>
        <p>"PlateWise has made meal planning a breeze. Thank you!"</p>
        <p>- Jane Doe</p>
      </div>
      <div className="faq">
        <h2>FAQ</h2>
        <button>What is PlateWise?</button>
        <div className="faq-item">
          <p>PlateWise is a meal planning app that helps you plan your meals with ease.</p>
        </div>
        <button>How does it work?</button>
        <div className="faq-item">
          <p>Sign up and create your account. Choose your meal plan and customize it to your liking. Get your weekly meal plan and shopping list.</p>
        </div>
        <button>What are the pricing plans?</button>
        <div className="faq-item">
          <p>PlateWise offers three pricing plans: Basic, Pro, and Premium.</p>
        </div>
      </div>
      <div className="footer">
        <p>© 2023 PlateWise. All rights reserved.</p>
      </div>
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
        {emailError && <p role="alert" style={{ color: 'red' }}>{emailError}</p>}
        {successMessage && <p role="alert" style={{ color: 'green' }}>{successMessage}</p>}
        <button type="submit">Sign Up</button>
      </form>
    </div>
  );
}

export default App;
