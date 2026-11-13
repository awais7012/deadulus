import React, { useState } from 'react';
import { Page, Header, Section, Grid, Card, Button, Input, Textarea, Notice, Footer, Hero, Art } from './kit.jsx';
import { projects, services } from './data';

const App = () => {
  const [activeCategory, setActiveCategory] = useState('All');

  const filteredProjects = projects.filter(project => activeCategory === 'All' || project.category === activeCategory);

  return (
    <Page theme="calm-indigo">
      <Header brand="Sara Malik" links={[{ label: 'About', href: '#about' }, { label: 'Gallery', href: '#gallery' }, { label: 'Services', href: '#services' }, { label: 'Contact', href: '#contact' }]} />
      <Hero title="Sara Malik" subtitle="Freelance Photographer" actions={[{ label: 'View Portfolio', onClick: () => {} }, { label: 'Contact Me', onClick: () => {} }]} art={<Art emoji="📷" hue={0} ratio={1} />} />
      <Section id="about" title="About" subtitle="Hello! I'm Sara Malik, a freelance photographer specializing in capturing life's moments.">
        <p>Welcome to my portfolio! I'm passionate about capturing the beauty of the world through my lens. Whether it's weddings, travel, portraits, events, branding, or landscapes, I strive to create stunning images that tell a story.</p>
      </Section>
      <Section id="gallery" title="Gallery" subtitle="Explore my work">
        <Tabs items={['All', 'Photography']} value={activeCategory} onChange={setActiveCategory} />
        <Grid min={2}>
          {filteredProjects.map(project => (
            <Card key={project.id} hover flush>
              <Art emoji={project.emoji} hue={0} ratio={1} />
              <h3>{project.title}</h3>
              <p>{project.description}</p>
              <Button variant="primary" size="sm" onClick={() => {}}>
                View More
              </Button>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="services" title="Services" subtitle="What I Offer">
        <Grid min={3}>
          {services.map(service => (
            <Card key={service.id} hover flush>
              <h3>{service.name}</h3>
              <p>{service.description}</p>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="contact" title="Contact" subtitle="Get in Touch">
        <form onSubmit={e => e.preventDefault()}>
          <Input label="Name" required />
          <Input label="Email" type="email" required />
          <Textarea label="Message" required />
          <Button variant="primary" size="md" onClick={() => {}}>
            Send Message
          </Button>
          <Notice tone="success" message="Thank you for your message!" />
        </form>
      </Section>
      <Footer>
        <p>&copy; 2023 Sara Malik. All rights reserved.</p>
      </Footer>
    </Page>
  );
};

export default App;
