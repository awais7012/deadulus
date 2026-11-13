import { useState } from 'react';
import {
  Page, Header, Hero, Section, Grid, Card, Art, Badge, Row, Avatar, Input, Textarea, Button, Notice, Footer,
} from './kit.jsx';
import { projects, services } from './data';

export default function App() {
  const [filter, setFilter] = useState('All');
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const filteredProjects = projects.filter(p => filter === 'All' || p.category === filter);

  const submit = (e) => {
    e.preventDefault();
    if (email.trim() && message.trim()) setSent(true);
  };

  return (
    <Page theme="sunset-coral">
      <Header
        brand="Sara Malik"
        links={[
          { label: 'About', href: '#about' },
          { label: 'Gallery', href: '#gallery' },
          { label: 'Services', href: '#services' },
          { label: 'Contact', href: '#contact' },
        ]}
      />
      <Hero
        title="Sara Malik"
        subtitle="Freelance Photographer"
        actions={<Button onClick={() => document.getElementById('contact').scrollIntoView()}>Get in touch</Button>}
        art={<Art emoji="📷" hue={30} ratio="4 / 3" label="Photography placeholder" />}
      />
      <Section id="about" title="About">
        <p>With over 10 years of experience, Sara Malik is a professional photographer specializing in capturing life's most beautiful moments. From weddings to portraits, Sara's passion for photography shines through in every shot.</p>
      </Section>
      <Section id="gallery" title="Gallery">
        <Row gap={2}>
          <Button onClick={() => setFilter('All')} active={filter === 'All'}>All</Button>
          <Button onClick={() => setFilter('Weddings')} active={filter === 'Weddings'}>Weddings</Button>
          <Button onClick={() => setFilter('Portraits')} active={filter === 'Portraits'}>Portraits</Button>
          <Button onClick={() => setFilter('Landscapes')} active={filter === 'Landscapes'}>Landscapes</Button>
        </Row>
        <Grid min={240}>
          {filteredProjects.map((p) => (
            <Card key={p.id} hover flush>
              <Art emoji={p.emoji} hue={p.hue} ratio="16 / 9" label={p.title} />
              <div className="card-body">
                <h3>{p.title}</h3>
                <p className="muted">{p.description}</p>
                <Row gap={2}>
                  <Badge key={p.category}>{p.category}</Badge>
                </Row>
              </div>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="services" title="Services">
        <Grid min={240}>
          {services.map((s) => (
            <Card key={s.id} hover flush>
              <Art emoji={s.emoji} hue={s.hue} ratio="16 / 9" label={s.title} />
              <div className="card-body">
                <h3>{s.title}</h3>
                <p>{s.description}</p>
              </div>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="contact" title="Contact" subtitle="Let's capture your story together.">
        <Card>
          {sent ? (
            <Notice>Thanks! I will reply within two days.</Notice>
          ) : (
            <form className="stack" onSubmit={submit}>
              <Row>
                <Avatar name="Sara Malik" />
                <span className="muted">sara@example.com</span>
              </Row>
              <Input label="Your email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Textarea label="Message" value={message} onChange={(e) => setMessage(e.target.value)} />
              <Button type="submit">Send message</Button>
            </form>
          )}
        </Card>
      </Section>
      <Footer>© Sara Malik</Footer>
    </Page>
  );
}
