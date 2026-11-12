import { useState } from 'react'
import { Page, Header, Hero, Section, Grid, Card, Art, Badge, Button, Input, Notice, Row, Footer } from './kit.jsx'
import { features, plans } from './data'

export default function App() {
  const [email, setEmail] = useState('')
  const [joined, setJoined] = useState(false)
  const valid = email.includes('@') && email.includes('.')

  return (
    <Page theme="sunset-coral">
      <Header
        brand="Focusly"
        links={[
          { label: 'Features', href: '#features' },
          { label: 'Pricing', href: '#pricing' },
          { label: 'Join', href: '#join' },
        ]}
        right={<Button size="sm" onClick={() => document.getElementById('join').scrollIntoView()}>Sign up</Button>}
      />
      <Hero
        title="Protect the hours that matter"
        subtitle="Focusly guards your calendar so deep work actually happens."
        actions={<Button onClick={() => document.getElementById('join').scrollIntoView()}>Start free</Button>}
        art={<Art emoji="🎯" hue={10} ratio="4 / 3" label="Focus" />}
      />
      <Section id="features" title="Why teams choose Focusly">
        <Grid min={240}>
          {features.map((f) => (
            <Card key={f.id} hover>
              <div aria-hidden="true" style={{ fontSize: '2rem' }}>{f.emoji}</div>
              <h3>{f.title}</h3>
              <p className="muted">{f.text}</p>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="pricing" title="Simple pricing">
        <Grid min={240}>
          {plans.map((p) => (
            <Card key={p.id}>
              <Row between>
                <h3>{p.name}</h3>
                {p.popular && <Badge tone="success">Popular</Badge>}
              </Row>
              <p className="price">{p.price}</p>
              <p className="muted">{p.note}</p>
              <ul>
                {p.perks.map((perk) => (
                  <li key={perk}>{perk}</li>
                ))}
              </ul>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="join" title="Join the waiting list">
        <Card>
          {joined ? (
            <Notice>You are on the list. We will email you soon.</Notice>
          ) : (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault()
                if (valid) setJoined(true)
              }}
            >
              <Input label="Email" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              {!valid && email.length > 0 && <Notice tone="warning">Please enter a valid email address.</Notice>}
              <Button type="submit" disabled={!valid}>Join the list</Button>
            </form>
          )}
        </Card>
      </Section>
      <Footer>© Focusly</Footer>
    </Page>
  )
}
