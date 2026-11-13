import { useState } from 'react'
import {
  Page, Header, Hero, Section, Grid, Card, Art, Badge, Row, Avatar, Input, Textarea, Button, Notice, Footer,
} from './kit.jsx'
import { projects, services } from './data'

export default function App() {
  const [sent, setSent] = useState(false)
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState('All')

  const submit = (e) => {
    e.preventDefault()
    if (email.trim() && message.trim()) setSent(true)
  }

  const filteredProjects = projects.filter(p => filter === 'All' || p.category === filter)

  return (
    <Page theme="ocean-teal">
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
        art={<Art emoji="📸" hue={30} ratio="4 / 3" label="Photography placeholder" />}
      />
      <Section id="about" title="About">
        <p>Passionate about capturing life's moments, Sara Malik is a freelance photographer specializing in candid and documentary styles. With a keen eye for detail and a creative approach, she brings each project to life with her unique perspective.</p>
      </Section>
      <Section id="gallery" title="Gallery">
        <Tabs items={['All', 'Weddings', 'Portraits', 'Landscapes']} value={filter} onChange={setFilter} />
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
  )
}
