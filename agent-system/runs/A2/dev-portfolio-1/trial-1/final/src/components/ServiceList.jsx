import React from 'react';
import { services } from '../data';

const ServiceList = () => (
  <section id="services" className="services">
    <div className="container">
      <h2>Services</h2>
      <ul>
        {services.map(service => (
          <li key={service.id} className="service-item">
            <h3 className="service-title">{service.title}</h3>
            <p className="service-description">{service.description}</p>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

export default ServiceList;
