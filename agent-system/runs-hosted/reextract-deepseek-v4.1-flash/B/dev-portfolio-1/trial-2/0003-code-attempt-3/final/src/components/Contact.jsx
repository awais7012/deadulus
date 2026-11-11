import { useState } from "react";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INITIAL = {
  name: "",
  email: "",
  projectType: "Portrait",
  message: "",
};

export default function Contact() {
  const [values, setValues] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  function validate(v) {
    const next = {};
    if (!v.name.trim()) {
      next.name = "Please enter your name.";
    } else if (v.name.trim().length < 2) {
      next.name = "Name must be at least 2 characters.";
    }

    if (!v.email.trim()) {
      next.email = "Please enter your email.";
    } else if (!EMAIL_RE.test(v.email.trim())) {
      next.email = "Please enter a valid email address.";
    }

    if (!v.message.trim()) {
      next.message = "Please tell me a little about your project.";
    } else if (v.message.trim().length < 10) {
      next.message = "Message must be at least 10 characters.";
    }

    return next;
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setSubmitted(false);
      return;
    }

    setSubmitted(true);
    setValues(INITIAL);
  }

  return (
    <section className="section" id="contact">
      <div className="container">
        <div className="contact-grid">
          <div className="contact-info">
            <span className="eyebrow">Contact</span>
            <h2>Let's make something together</h2>
            <p>
              Tell me about your project and I'll get back to you within two
              working days. For urgent bookings, email is best.
            </p>
            <ul>
              <li>
                <strong>Email</strong>
                hello@saramalik.photo
              </li>
              <li>
                <strong>Based in</strong>
                Lahore, PK · available worldwide
              </li>
              <li>
                <strong>Response time</strong>
                Within 2 working days
              </li>
            </ul>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            {submitted && (
              <div className="form-success" role="status">
                Thanks! Your message has been sent — I'll be in touch soon.
              </div>
            )}

            <div className={`form-field${errors.name ? " has-error" : ""}`}>
              <label htmlFor="name">Name</label>
              <input
                id="name"
                name="name"
                type="text"
                value={values.name}
                onChange={handleChange}
                placeholder="Your full name"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "name-error" : undefined}
              />
              {errors.name && (
                <span className="error-text" id="name-error">
                  {errors.name}
                </span>
              )}
            </div>

            <div className={`form-field${errors.email ? " has-error" : ""}`}>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                value={values.email}
                onChange={handleChange}
                placeholder="you@example.com"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
              />
              {errors.email && (
                <span className="error-text" id="email-error">
                  {errors.email}
                </span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="projectType">Project type</label>
              <select
                id="projectType"
                name="projectType"
                value={values.projectType}
                onChange={handleChange}
              >
                <option>Portrait</option>
                <option>Wedding</option>
                <option>Brand</option>
                <option>Travel / Editorial</option>
                <option>Other</option>
              </select>
            </div>

            <div className={`form-field${errors.message ? " has-error" : ""}`}>
              <label htmlFor="message">Message</label>
              <textarea
                id="message"
                name="message"
                value={values.message}
                onChange={handleChange}
                placeholder="Tell me about your project, dates, and location…"
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? "message-error" : undefined}
              />
              {errors.message && (
                <span className="error-text" id="message-error">
                  {errors.message}
                </span>
              )}
            </div>

            <button type="submit" className="btn btn-primary">
              Send Message
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
