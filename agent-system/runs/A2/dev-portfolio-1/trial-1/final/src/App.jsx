import React from 'react';
import Hero from './components/Hero';
import About from './components/About';
import Gallery from './components/Gallery';
import ServiceList from './components/ServiceList';
import ContactForm from './components/ContactForm';

const App = () => (
  <div className="App">
    <Hero />
    <About />
    <Gallery />
    <ServiceList />
    <ContactForm />
    <footer>
      <p>&copy; 2023 Sara Malik Photography. All rights reserved.</p>
    </footer>
  </div>
);

export default App;
