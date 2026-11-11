import { useState } from 'react';

export default function CheckoutForm({ subtotal, onPlaceOrder, onBack }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  const validateEmail = (email) => {
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  };

  const validate = () => {
    const newErrors = {};
    if (!name.trim()) {
      newErrors.name = 'Name is required';
    }
    if (!email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!validateEmail(email)) {
      newErrors.email = 'Please enter a valid email address';
    }
    return newErrors;
  };

  const handleBlur = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    const newErrors = validate();
    setErrors(newErrors);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = validate();
    setErrors(newErrors);
    setTouched({ name: true, email: true });

    if (Object.keys(newErrors).length === 0) {
      onPlaceOrder();
    }
  };

  return (
    <div className="checkout-form">
      <button className="back-btn" onClick={onBack}>
        ← Back to Cart
      </button>
      <h3>Checkout</h3>
      <div className="order-summary">
        <p>Order Total: <strong>${subtotal.toFixed(2)}</strong></p>
      </div>
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="checkout-name">
            Full Name <span className="required">*</span>
          </label>
          <input
            type="text"
            id="checkout-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => handleBlur('name')}
            className={touched.name && errors.name ? 'input-error' : ''}
            aria-invalid={touched.name && errors.name ? 'true' : 'false'}
            aria-describedby={touched.name && errors.name ? 'name-error' : undefined}
          />
          {touched.name && errors.name && (
            <p className="error-message" id="name-error" role="alert">
              {errors.name}
            </p>
          )}
        </div>
        <div className="form-group">
          <label htmlFor="checkout-email">
            Email Address <span className="required">*</span>
          </label>
          <input
            type="email"
            id="checkout-email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => handleBlur('email')}
            className={touched.email && errors.email ? 'input-error' : ''}
            aria-invalid={touched.email && errors.email ? 'true' : 'false'}
            aria-describedby={touched.email && errors.email ? 'email-error' : undefined}
          />
          {touched.email && errors.email && (
            <p className="error-message" id="email-error" role="alert">
              {errors.email}
            </p>
          )}
        </div>
        <button type="submit" className="btn btn-primary place-order-btn">
          Place Order
        </button>
      </form>
    </div>
  );
}
