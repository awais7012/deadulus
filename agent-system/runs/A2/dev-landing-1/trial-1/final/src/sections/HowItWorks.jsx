import React from 'react';
import { howItWorks } from '../data';

const HowItWorks = () => {
  return (
    <section className="how-it-works">
      <div className="container">
        <h2>How it works</h2>
        <ol>
          {howItWorks.map((step, index) => (
            <li key={index}>
              <h3>{step.step1}</h3>
              <p>Sign up for an account</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

export default HowItWorks;
