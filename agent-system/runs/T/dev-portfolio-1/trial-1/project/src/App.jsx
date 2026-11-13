import { useState } from 'react'
import {
  Page, Header, Hero, Section, Grid, Card, Art, Badge, Row, Avatar, Input, Textarea, Button, Notice, Footer,
} from './kit.jsx'
import { profile, projects, services } from './data'

export default function App() {
  const [sent, setSent] = useState(false)
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState('All')

  const submit = (e) => {
    e.preventDefault()
    if (email.trim() && message.trim()) setSent(true)
  }

  const filteredProjects = projects.filter(p => filter === 'All' || p.tags.includes(filter))

  return (
    <Page theme="ocean-teal">
      <Header
        brand={profile.name}
        links={[
          { label: 'About', href: '#about' },
          { label: 'Gallery', href: '#gallery' },
          { label: 'Services', href: '#services' },
          { label: 'Contact', href: '#contact' },
        ]}
      />
      <Hero
        title={profile.role}
        subtitle={profile.intro}
        actions={<Button onClick={() => document.getElementById('contact').scrollIntoView()}>Get in touch</Button>}
        art={<Art emoji="📷" hue={30} ratio="4 / 3" label="Photography placeholder" />}
      />
      <Section id="about" title="About">
        <p>Sara Malik is a freelance photographer based in New York City. With a passion for capturing life's moments, she specializes in wedding, travel, portrait, event, street, and fashion photography. Sara's work is known for its unique perspective and ability to tell a story through her lens.</p>
      </Section>
      <Section id="gallery" title="Gallery">
        <Row gap={2}>
          {services.map((s) => (
            <Badge key={s} onClick={() => setFilter(s)} tone={filter === s ? 'primary' : 'secondary'}>{s}</Badge>
          ))}
        </Row>
        <Grid min={240}>
          {filteredProjects.map((p) => (
            <Card key={p.id} hover flush>
              <Art emoji={p.emoji} hue={p.hue} ratio="16 / 9" label={p.title} />
              <div className="card-body">
                <h3>{p.title}</h3>
                <p className="muted">{p.summary}</p>
              </div>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="services" title="Services">
        <Row gap={2}>
          {services.map((s) => (
            <Badge key={s}>{s}</Badge>
          ))}
        </Row>
      </Section>
      <Section id="contact" title="Contact" subtitle="Let's capture your story together.">
        <Card>
          {sent ? (
            <Notice>Thanks! I will reply within two days.</Notice>
          ) : (
            <form className="stack" onSubmit={submit}>
              <Row>
                <Avatar name={profile.name} />
                <span className="muted">{profile.email}</span>
              </Row>
              <Input label="Your email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Textarea label="Message" value={message} onChange={(e) => setMessage(e.target.value)} />
              <Button type="submit">Send message</Button>
            </form>
          )}
        </Card>
      </Section>
      <Footer>© {profile.name}</Footer>
    </Page>
  )
}
