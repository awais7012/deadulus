// Daedalus 2.0 — demo: SaaS landing page.
//
// Exercises: AppShell, Section rhythm, Art hero, Grid features, Card pricing with a highlighted plan,
// Accordion FAQ, Badge, Button hierarchy (one primary action per view), LinkButton.
// Design intent: a single visual hierarchy — display headline, one supporting lead, one primary CTA,
// then supporting sections. No more than one primary button above the fold.

import React from 'react'
import { AppShell } from '@/components/shared/layouts.jsx'
import { Art, Grid, Row, Section, Stack } from '@/components/ui/layout.jsx'
import { Badge, Card } from '@/components/ui/data.jsx'
import { Button, LinkButton } from '@/components/ui/actions.jsx'
import { Accordion } from '@/components/ui/data.jsx'
import { Icon } from '@/components/ui/icons.jsx'

const FEATURES = [
  { icon: 'grid', title: 'Component library', body: 'Forty-plus accessible primitives with documented props, so every page looks like the same product.' },
  { icon: 'book', title: 'Engineering knowledge', body: 'Retrieval returns the rules that matter for the task at hand, not the whole manual.' },
  { icon: 'check-circle', title: 'Evidence-based repair', body: 'Failures are classified, diagnosed with real evidence, then patched in place.' },
  { icon: 'chart', title: 'Measured outcomes', body: 'Build, runtime, responsive and visual checks run on every generation.' },
  { icon: 'users', title: 'Team ready', body: 'Design tokens mean one theme change restyles every screen consistently.' },
  { icon: 'settings', title: 'Deterministic', body: 'Fixed seeds and write-once runs, so a result can be reproduced exactly.' },
]

const PLANS = [
  { name: 'Hobby', price: '$0', tagline: 'For experiments', features: ['1 workspace', 'Community support', 'Local models only'], cta: 'Start free', variant: 'secondary' },
  { name: 'Studio', price: '$29', tagline: 'For small teams', features: ['10 workspaces', 'Priority support', 'Retrieval tuning', 'Export to git'], cta: 'Choose Studio', variant: 'primary', highlight: true },
  { name: 'Lab', price: '$99', tagline: 'For research groups', features: ['Unlimited workspaces', 'Audit logs', 'Custom evaluations'], cta: 'Talk to us', variant: 'outline' },
]

export default function SaasLanding() {
  return (
    <AppShell
      brand="Daedalus"
      links={[
        { label: 'Product', href: '#demos/saas', active: true },
        { label: 'Pricing', href: '#demos/saas' },
        { label: 'Docs', href: '#demos/saas' },
        { label: 'Blog', href: '#demos/saas' },
      ]}
      actions={<Button size="sm" variant="secondary">Sign in</Button>}
      footer={
        <Row between gap={4}>
          <span>© 2026 Daedalus</span>
          <span className="dd-muted">Small models, engineered environment</span>
        </Row>
      }
    >
      <Section size="roomy">
        <Grid min={22} gap={8}>
          <Stack gap={5}>
            <Badge variant="accent" icon="star">Now measuring arm A5</Badge>
            <h1 className="dd-display">Better websites from small open models.</h1>
            <p className="dd-lead">
              Daedalus gives a 7B model a component library, an engineering knowledge base and evidence-based
              repair — so its output looks like a professional team built it.
            </p>
            <Row gap={3}>
              <Button size="lg" iconAfter="arrow-right">Start building</Button>
              <LinkButton size="lg" variant="outline" href="#demos/dashboard">See a dashboard</LinkButton>
            </Row>
            <Row gap={5} className="dd-muted dd-text-sm">
              <span className="dd-inline"><Icon name="check" size={14} /> No credit card</span>
              <span className="dd-inline"><Icon name="check" size={14} /> Runs locally</span>
              <span className="dd-inline"><Icon name="check" size={14} /> Open benchmark</span>
            </Row>
          </Stack>
          <Art hue={248} emoji="🏛️" label="Product preview" height={22} />
        </Grid>
      </Section>

      <Section id="features" title="Everything a junior engineer needs on day one" subtitle="Six systems that substitute for experience — each independently measurable.">
        <Grid min={16} gap={6}>
          {FEATURES.map((f) => (
            <Card key={f.title} variant="elevated">
              <Stack gap={3}>
                <span className="dd-empty__icon"><Icon name={f.icon} size={20} /></span>
                <h3 className="dd-h4">{f.title}</h3>
                <p className="dd-muted dd-text-sm">{f.body}</p>
              </Stack>
            </Card>
          ))}
        </Grid>
      </Section>

      <Section id="pricing" title="Simple pricing" subtitle="Start free, upgrade when the sweeps get long.">
        <Grid min={16} gap={6}>
          {PLANS.map((plan) => (
            <Card
              key={plan.name}
              variant={plan.highlight ? 'elevated' : 'default'}
              title={plan.name}
              subtitle={plan.tagline}
              actions={plan.highlight ? <Badge variant="accent">Most popular</Badge> : null}
              footer={
                <Button variant={plan.variant} block iconAfter={plan.highlight ? 'arrow-right' : undefined}>
                  {plan.cta}
                </Button>
              }
            >
              <Stack gap={4}>
                <span className="dd-stat__value">{plan.price}<span className="dd-hint" style={{ fontSize: 'var(--fs-sm)' }}> /month</span></span>
                <ul className="dd-stack" style={{ gap: 'var(--space-2)', listStyle: 'none', padding: 0 }}>
                  {plan.features.map((item) => (
                    <li key={item} className="dd-inline dd-text-sm">
                      <Icon name="check" size={15} />
                      {item}
                    </li>
                  ))}
                </ul>
              </Stack>
            </Card>
          ))}
        </Grid>
      </Section>

      <Section id="faq" size="tight" title="Questions">
        <Grid min={22} gap={8}>
          <Accordion
            items={[
              { id: 'q1', title: 'Which models are supported?', content: <p>Any local model served by Ollama, plus hosted open-weight models when a budget is available. The benchmark pins one model at a time.</p> },
              { id: 'q2', title: 'Do I need a GPU?', content: <p>No. The whole pipeline runs on an M1 MacBook Air with 16 GB of RAM.</p> },
              { id: 'q3', title: 'Can I use my own components?', content: <p>Yes — the starter exposes protected, controlled and model-owned zones, so your primitives stay yours.</p> },
            ]}
          />
          <Card variant="elevated">
            <Stack gap={4}>
              <h3 className="dd-h3">Ready when you are</h3>
              <p className="dd-muted">Generate a storefront, a dashboard or a portfolio in one command.</p>
              <Row gap={3}>
                <Button iconAfter="arrow-right">Create an account</Button>
                <LinkButton variant="ghost" href="#demos/portfolio">See a portfolio</LinkButton>
              </Row>
            </Stack>
          </Card>
        </Grid>
      </Section>
    </AppShell>
  )
}
