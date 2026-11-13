import React, { useState } from 'react';
import { Page, Header, Hero, Section, Grid, Card, Art, Badge, Button, Input, Notice, Row, Footer } from './kit.jsx';
import { features, plans, testimonials } from './data';

export default function App() {
  const [email, setEmail] = useState('');
  const [joined, setJoined] = useState(false);
  const valid = email.includes('@') && email.includes('.');

  return (
    <Page theme="sunset-coral">
      <Header
        brand="PlateWise"
        links={[
          { label: 'Features', href: '#features' },
          { label: 'How It Works', href: '#how-it-works' },
          { label: 'Pricing', href: '#pricing' },
          { label: 'Join', href: '#join' },
        ]}
        right={<Button size="sm" onClick={() => document.getElementById('join').scrollIntoView()}>Sign up</Button>}
      />
      <Hero
        title="Plan your meals with ease"
        subtitle="PlateWise makes meal planning simple and delicious."
        actions={<Button onClick={() => document.getElementById('join').scrollIntoView()}>Get Started</Button>}
        art={<Art emoji="🍽️" hue={10} ratio="4 / 3" label="Meal Planning" />}
      />
      <Section id="features" title="Why Choose PlateWise">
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
      <Section id="how-it-works" title="How It Works">
        <Grid min={240}>
          <Card hover>
            <h3>1. Set Your Preferences</h3>
            <p>Choose your dietary preferences and meal preferences.</p>
          </Card>
          <Card hover>
            <h3>2. Get Your Meal Plan</h3>
            <p>PlateWise will generate a personalized meal plan for you.</p>
          </Card>
          <Card hover>
            <h3>3. Enjoy Your Meals</h3>
            <p>Follow the meal plan and enjoy delicious meals at home.</p>
          </Card>
        </Grid>
      </Section>
      <Section id="pricing" title="Pricing">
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
      <Section id="testimonials" title="What Our Customers Say">
        <Grid min={240}>
          {testimonials.map((t) => (
            <Card key={t.id}>
              <p className="muted">{t.quote}</p>
              <p className="muted">- {t.name}</p>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section id="join" title="Join the PlateWise Community">
        <Card>
          {joined ? (
            <Notice>You are on the list. We will email you soon.</Notice>
          ) : (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                if (valid) {
                  setJoined(true);
                  setEmail('');
                }
              }}
            >
              <Input label="Email" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              {!valid && email.length > 0 && <Notice tone="warning">Please enter a valid email address.</Notice>}
              <Button type="submit" disabled={!valid}>Join the list</Button>
            </form>
          )}
        </Card>
      </Section>
      <Footer>© PlateWise</Footer>
    </Page>
  );
}
