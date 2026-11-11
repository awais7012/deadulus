import React, { useState } from 'react';

function App() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');

  const handleEmailChange = (e) => {
    setEmail(e.target.value);
    setEmailError('');
  };

  const handleEmailSubmit = (e) => {
    e.preventDefault();
    if (!email) {
      setEmailError('Email is required');
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      setEmailError('Invalid email address');
    } else {
      // Handle email submission
      alert('Thank you for signing up!');
      setEmail('');
    }
  };

  return (
    <div>
      <div className="hero">
        <h1>PlateWise</h1>
        <p>Your Personal Meal Planner</p>
        <button onClick={() => alert('Sign up now!')}>Sign Up Now</button>
      </div>
      <div className="features">
        <h2>Features</h2>
        <div className="feature">
          <img src="https://via.placeholder.com/100" alt="Feature 1" />
          <p>Feature 1 Description</p>
        </div>
        <div className="feature">
          <img src="https://via.placeholder.com/100" alt="Feature 2" />
          <p>Feature 2 Description</p>
        </div>
        <div className="feature">
          <img src="https://via.placeholder.com/100" alt="Feature 3" />
          <p>Feature 3 Description</p>
        </div>
      </div>
      <div className="how-it-works">
        <h2>How It Works</h2>
        <div className="step">
          <img src="https://via.placeholder.com/100" alt="Step 1" />
          <p>Step 1 Description</p>
        </div>
        <div className="step">
          <img src="https://via.placeholder.com/100" alt="Step 2" />
          <p>Step 2 Description</p>
        </div>
        <div className="step">
          <img src="https://via.placeholder.com/100" alt="Step 3" />
          <p>Step 3 Description</p>
        </div>
      </div>
      <div className="pricing">
        <h2>Pricing</h2>
        <div className="plan">
          <h3>Basic</h3>
          <p>$9.99/month</p>
          <button onClick={() => alert('Sign up now!')}>Sign Up</button>
        </div>
        <div className="plan">
          <h3>Pro</h3>
          <p>$19.99/month</p>
          <button onClick={() => alert('Sign up now!')}>Sign Up</button>
        </div>
        <div className="plan">
          <h3>Enterprise</h3>
          <p>$49.99/month</p>
          <button onClick={() => alert('Sign up now!')}>Sign Up</button>
        </div>
      </div>
      <div className="testimonials">
        <h2>Testimonials</h2>
        <div className="testimonial">
          <img src="https://via.placeholder.com/50" alt="Testimonial 1" />
          <p>"PlateWise has made meal planning a breeze! Highly recommend!"</p>
        </div>
        <div className="testimonial">
          <img src="https://via.placeholder.com/50" alt="Testimonial 2" />
          <p>"The customer service is top-notch. Thank you, PlateWise!"</p>
        </div>
      </div>
      <div className="faq">
        <h2>FAQ</h2>
        <div className="question" onClick={() => alert('Answer to Question 1')}>
          Question 1
        </div>
        <div className="answer">
          Answer to Question 1
        </div>
        <div className="question" onClick={() => alert('Answer to Question 2')}>
          Question 2
        </div>
        <div className="answer">
          Answer to Question 2
        </div>
      </div>
      <div className="email-signup">
        <h2>Sign Up for Our Newsletter</h2>
        <form onSubmit={handleEmailSubmit}>
          <input
            type="email"
            value={email}
            onChange={handleEmailChange}
            placeholder="Enter your email"
          />
          {emailError && <p style={{ color: 'red' }}>{emailError}</p>}
          <button type="submit">Subscribe</button>
        </form>
      </div>
    </div>
  );
}

export default App;
