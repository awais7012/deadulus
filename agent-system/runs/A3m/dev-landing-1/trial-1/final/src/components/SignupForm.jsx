import React, { useState } from 'react';

const SignupForm = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email) {
      setError('Email is required');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setError('Invalid email address');
      return;
    }
    setError('');
    setSuccess('Thank you for signing up!');
    setEmail('');
  };

  return (
    <form onSubmit={handleSubmit} className="form">
      <div className="form-group">
        <label htmlFor="email">Email</label>
        <input
          type="email"
          id="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        {error && <div className="error" role="alert">{error}</div>}
      </div>
      {success && <div className="success-message">{success}</div>}
      <button type="submit">Sign Up</button>
    </form>
  );
};

export default SignupForm;
