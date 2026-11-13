import React, { useState } from 'react';
import { Page, Header, Section, Grid, Card, Badge, Notice, Button, Input, Textarea, Tabs } from './kit.jsx';
import { projects, services } from './data';

const App = () => {
  const [activeTag, setActiveTag] = useState('All');

  const filteredProjects = projects.filter(project => activeTag === 'All' || project.tags.includes(activeTag));

  return (
    <Page theme="calm-indigo">
      <Header brand="Sara Malik" links={[{ label: 'About', href: '#about' }, { label: 'Gallery', href: '#gallery' }, { label: 'Services', href: '#services' }, { label: 'Contact', href: '#contact' }]} />
      <Hero title="Sara Malik" subtitle="Freelance Photographer" actions={[{ label: 'View Portfolio', href: '#gallery' }, { label: 'Contact Me', href: '#contact' }]} art={<Art emoji="📸" hue={0} ratio={1} />} />
      <Section id="about" title="About" subtitle="Hello! I'm Sara Malik, a freelance photographer specializing in capturing life's moments.">
        <p>Welcome to my portfolio. I'm passionate about creating beautiful and meaningful images that tell stories and evoke emotions. Let's work together to bring your vision to life.</p>
      </Section>
      <Section id="gallery" title="Gallery" subtitle="Explore my latest projects">
        <Tabs items={['All', ...new Set(projects.flatMap(project => project.tags))]} value={activeTag} onChange={setActiveTag} />
        <Grid min={3}>
          {filteredProjects.map(project => (
            <Card key={project.id} hover flush>
              <Art emoji={project.emoji} hue={0} ratio={1} />
              <h3>{project.title}</h3>
              <p>{project.description}</p>
              <Badge tone="primary">{project.tags.join(', ')}</Badge>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="services" title="Services" subtitle="What I Offer">
        <Grid min={3}>
          {services.map(service => (
            <Card key={service} hover flush>
              <h3>{service}</h3>
              <p>From weddings to landscapes, I capture the essence of your moments.</p>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="contact" title="Contact" subtitle="Get in Touch">
        <form>
          <Input label="Name" required />
          <Input label="Email" required />
          <Textarea label="Message" required />
          <Button variant="primary" type="submit">Send Message</Button>
        </form>
        <Notice tone="success" hidden>Thank you for your message! We will get back to you soon.</Notice>
      </Section>
      <Footer>
        <p>&copy; 2023 Sara Malik. All rights reserved.</p>
      </Footer>
    </Page>
  );
};

export default App;
