import React from 'react';
import { pricing } from '../data';

const Pricing = () => {
  return (
    <section className="pricing">
      <div className="container">
        <h2>Pricing</h2>
        <div className="grid">
          {pricing.map((plan, index) => (
            <div key={index} className="card">
              <h3>{plan.plan1}</h3>
              <p>${plan.price}/month</p>
              <p>{plan.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Pricing;
