import React from 'react';
import { testimonials } from '../data';

const Testimonials = () => {
  return (
    <section className="testimonials">
      <div className="container">
        <h2>Testimonials</h2>
        <div className="grid">
          {testimonials.map((testimonial, index) => (
            <div key={index} className="card">
              <p>{testimonial.testimonial1}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Testimonials;
