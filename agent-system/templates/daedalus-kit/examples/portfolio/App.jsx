import { useState } from 'react'
import {
  Page, Header, Hero, Section, Grid, Card, Art, Badge, Row, Avatar, Input, Textarea, Button, Notice, Footer,
} from './kit.jsx'
import { profile, projects, skills } from './data'

export default function App() {
  const [sent, setSent] = useState(false)
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')

  const submit = (e) => {
    e.preventDefault()
    if (email.trim() && message.trim()) setSent(true)
  }

  return (
    <Page theme="ocean-teal">
      <Header
        brand={profile.name}
        links={[
          { label: 'Work', href: '#work' },
          { label: 'Skills', href: '#skills' },
          { label: 'Contact', href: '#contact' },
        ]}
      />
      <Hero
        title={profile.role}
        subtitle={profile.intro}
        actions={<Button onClick={() => document.getElementById('contact').scrollIntoView()}>Get in touch</Button>}
        art={<Art emoji="🎨" hue={180} ratio="4 / 3" label="Portrait placeholder" />}
      />
      <Section id="work" title="Selected work">
        <Grid min={240}>
          {projects.map((p) => (
            <Card key={p.id} hover flush>
              <Art emoji={p.emoji} hue={p.hue} ratio="16 / 9" label={p.title} />
              <div className="card-body">
                <h3>{p.title}</h3>
                <p className="muted">{p.summary}</p>
                <Row gap={2}>
                  {p.tags.map((t) => (
                    <Badge key={t}>{t}</Badge>
                  ))}
                </Row>
              </div>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="skills" title="Skills">
        <Row gap={2}>
          {skills.map((s) => (
            <Badge key={s}>{s}</Badge>
          ))}
        </Row>
      </Section>
      <Section id="contact" title="Contact" subtitle="Tell me about your project.">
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
