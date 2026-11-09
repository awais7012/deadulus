import React from 'react';
import { features } from '../data';

const Features = () => {
  return (
    <section className="features">
      <div className="container">
        <h2>Features</h2>
        <div className="grid">
          {features.map((feature, index) => (
            <div key={index} className="card">
              <h3>{feature.feature1}</h3>
              <p>Customizable meal ideas</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Features;
