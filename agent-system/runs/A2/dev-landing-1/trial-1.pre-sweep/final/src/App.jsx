import React from 'react';
import Hero from './sections/Hero';
import Features from './sections/Features';
import HowItWorks from './sections/HowItWorks';
import Pricing from './sections/Pricing';
import Testimonials from './sections/Testimonials';
import SignupForm from './components/SignupForm';

const App = () => {
  return (
    <div className="App">
      <Hero />
      <Features />
      <HowItWorks />
      <Pricing />
      <Testimonials />
      <SignupForm />
    </div>
  );
};

export default App;
