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
      next.name = "Please tell me your name.";
    } else if (v.name.trim().length < 2) {
      next.name = "That name looks a little short.";
    }

    if (!v.email.trim()) {
      next.email = "An email is required so I can reply.";
    } else if (!EMAIL_RE.test(v.email.trim())) {
      next.email = "That doesn't look like a valid email address.";
    }

    if (!v.message.trim()) {
      next.message = "Please add a few details about your project.";
    } else if (v.message.trim().length < 15) {
      next.message = "A little more detail would help (15+ characters).";
    }

    return next;
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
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
        <div className="section-head">
          <h2>Let's Work Together</h2>
          <p>
            Tell me a bit about your project and I'll get back to you within two
            business days.
          </p>
        </div>

        <div className="contact-grid">
          <div className="contact-info">
            <p>
              Based in Lahore, frequently in Lisbon. Happy to travel for the
              right story.
            </p>
            <ul>
              <li>
                <strong>Email</strong>
                hello@saramalik.photo
              </li>
              <li>
                <strong>Phone</strong>
                +92 300 000 0000
              </li>
              <li>
                <strong>Studio</strong>
                Gulberg III, Lahore
              </li>
            </ul>
          </div>

          <form className="form" onSubmit={handleSubmit} noValidate>
            {submitted && (
              <div className="form-success" role="status">
                Thanks — your message is on its way. I'll be in touch soon.
              </div>
            )}

            <div className={`field${errors.name ? " has-error" : ""}`}>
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
                <span className="error" id="name-error">
                  {errors.name}
                </span>
              )}
            </div>

            <div className={`field${errors.email ? " has-error" : ""}`}>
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
                <span className="error" id="email-error">
                  {errors.email}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="projectType">Project Type</label>
              <select
                id="projectType"
                name="projectType"
                value={values.projectType}
                onChange={handleChange}
              >
                <option>Portrait</option>
                <option>Wedding</option>
                <option>Editorial</option>
                <option>Travel</option>
                <option>Other</option>
              </select>
            </div>

            <div className={`field${errors.message ? " has-error" : ""}`}>
              <label htmlFor="message">Message</label>
              <textarea
                id="message"
                name="message"
                value={values.message}
                onChange={handleChange}
                placeholder="Dates, location, and what you have in mind…"
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? "message-error" : undefined}
              />
              {errors.message && (
                <span className="error" id="message-error">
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
