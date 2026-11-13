import React, { useState } from 'react';
import { Page, Header, Section, Grid, Card, Badge, Button, Input, Textarea, Notice, Footer } from './kit.jsx';
import { projects, services } from './data';

const App = () => {
  const [selectedTag, setSelectedTag] = useState('All');

  const filteredProjects = selectedTag === 'All' ? projects : projects.filter(project => project.tags.includes(selectedTag));

  return (
    <Page theme="calm-indigo">
      <Header brand="Sara Malik" links={[
        { label: 'Home', href: '#home' },
        { label: 'About', href: '#about' },
        { label: 'Gallery', href: '#gallery' },
        { label: 'Services', href: '#services' },
        { label: 'Contact', href: '#contact' }
      ]} />
      <Hero title="Sara Malik" subtitle="Freelance Photographer" actions={[
        { label: 'View Portfolio', onClick: () => {}} // Add scroll to gallery logic
      ]} art={<Art emoji="📸" hue={0} ratio={1} label="Photography" />} />
      <Section id="about" title="About" subtitle="Hello! I'm Sara Malik, a freelance photographer specializing in capturing life's moments.">
        <p>With a passion for capturing beauty and emotion, I bring my unique perspective to every project. Whether it's a wedding, a travel adventure, or a portrait session, I strive to create memories that last a lifetime.</p>
      </Section>
      <Section id="gallery" title="Gallery" subtitle="Explore my work">
        <Tabs items={services} value={selectedTag} onChange={setSelectedTag} />
        <Grid min={2}>
          {filteredProjects.map(project => (
            <Card key={project.id} hover flush>
              <Art emoji={project.emoji} hue={0} ratio={1} label={project.title} />
              <h3>{project.title}</h3>
              <p>{project.description}</p>
              <Badge tone="primary">{project.tags.join(', ')}</Badge>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="services" title="Services" subtitle="What I Offer">
        <Grid min={2}>
          {services.map(service => (
            <Card key={service} hover flush>
              <h3>{service}</h3>
              <p>From weddings to portraits, I offer a wide range of photography services to capture your special moments.</p>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="contact" title="Contact" subtitle="Get in Touch">
        <form onSubmit={(e) => {
          e.preventDefault();
          const name = e.target.elements.name.value;
          const email = e.target.elements.email.value;
          const message = e.target.elements.message.value;
          if (name && email && message) {
            alert('Thank you for your message!');
            e.target.reset();
          } else {
            alert('Please fill out all fields.');
          }
        }}>
          <Input label="Name" id="name" name="name" required />
          <Input label="Email" id="email" name="email" type="email" required />
          <Textarea label="Message" id="message" name="message" required />
          <Button variant="primary" type="submit">Send Message</Button>
        </form>
      </Section>
      <Footer>
        <Notice tone="primary">© 2023 Sara Malik. All rights reserved.</Notice>
      </Footer>
    </Page>
  );
};

export default App;
