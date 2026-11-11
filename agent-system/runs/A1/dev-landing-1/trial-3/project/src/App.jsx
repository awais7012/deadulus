import React, { useState } from 'react';

const App = () => {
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
      <header className="sticky-nav">
        <h1>PlateWise</h1>
        <button>Sign Up</button>
      </header>
      <main>
        <section className="hero">
          <h1>Plan Your Meals with Ease</h1>
          <p>Eat healthy, save time, and never worry about what to cook again.</p>
          <button onClick={() => {}} className="signup-btn">Sign Up Now</button>
        </section>
        <section className="features">
          <h2>Why PlateWise?</h2>
          <div>
            <h3>Easy Meal Planning</h3>
            <p>Create meal plans with just a few clicks.</p>
          </div>
          <div>
            <h3>Customizable Recipes</h3>
            <p>Choose from a variety of customizable recipes.</p>
          </div>
          <div>
            <h3>Weekly Grocery List</h3>
            <p>Generate a weekly grocery list for you.</p>
          </div>
          <div>
            <h3>Healthy Eating</h3>
            <p>Eat healthy, delicious meals every day.</p>
          </div>
          <div>
            <h3>Save Time</h3>
            <p>Save time by planning and preparing meals in advance.</p>
          </div>
          <div>
            <h3>Community Support</h3>
            <p>Join a community of like-minded individuals.</p>
          </div>
        </section>
        <section className="how-it-works">
          <h2>How It Works</h2>
          <ol>
            <li>
              <h3>Sign Up</h3>
              <p>Create an account and start planning your meals.</p>
            </li>
            <li>
              <h3>Create Meal Plans</h3>
              <p>Choose recipes and create meal plans for the week.</p>
            </li>
            <li>
              <h3>Generate Grocery List</h3>
              <p>Generate a weekly grocery list for you.</p>
            </li>
          </ol>
        </section>
        <section className="pricing">
          <h2>Pricing</h2>
          <div className="plan">
            <h3>Basic</h3>
            <p>Free</p>
            <p>Unlimited meal plans</p>
            <p>Access to all recipes</p>
            <p>Weekly grocery list</p>
            <button>Sign Up</button>
          </div>
          <div className="plan">
            <h3>Pro</h3>
            <p>$9.99/month</p>
            <p>Unlimited meal plans</p>
            <p>Access to all recipes</p>
            <p>Weekly grocery list</p>
            <p>Community support</p>
            <button>Sign Up</button>
          </div>
          <div className="plan">
            <h3>Premium</h3>
            <p>$19.99/month</p>
            <p>Unlimited meal plans</p>
            <p>Access to all recipes</p>
            <p>Weekly grocery list</p>
            <p>Community support</p>
            <p>Priority support</p>
            <button>Sign Up</button>
          </div>
        </section>
        <section className="testimonials">
          <h2>Testimonials</h2>
          <div className="testimonial">
            <p>"PlateWise has made meal planning a breeze. I love the community support."</p>
            <cite>- Jane Doe</cite>
          </div>
          <div className="testimonial">
            <p>"I've been using PlateWise for a few months now and it's been a game changer. I save so much time and eat healthier meals."</p>
            <cite>- John Smith</cite>
          </div>
        </section>
        <section className="faq">
          <h2>FAQ</h2>
          <div className="faq-item">
            <h3>What is PlateWise?</h3>
            <p>PlateWise is a meal planning app that helps you plan and prepare healthy meals in advance.</p>
          </div>
          <div className="faq-item">
            <h3>Is PlateWise free?</h3>
            <p>Yes, PlateWise is free for the basic plan. The Pro and Premium plans require a subscription fee.</p>
          </div>
          <div className="faq-item">
            <h3>What if I have a question?</h3>
            <p>Feel free to contact our support team for any questions or concerns.</p>
          </div>
        </section>
        <section className="signup">
          <h2>Sign Up for Free</h2>
          <form onSubmit={handleSubmit}>
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              name="email"
              value={email}
              onChange={handleEmailChange}
              onBlur={handleEmailBlur}
              required
            />
            {emailError && <p role="alert" style={{ color: 'var(--danger)' }}>{emailError}</p>}
            {successMessage && <p role="alert" style={{ color: 'var(--primary)' }}>{successMessage}</p>}
            <button type="submit">Sign Up</button>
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
