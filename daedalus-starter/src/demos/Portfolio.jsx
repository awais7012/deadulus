// Daedalus 2.0 — demo: portfolio (editorial theme).
//
// Exercises: AppShell, Art, interactive Cards, Badge tags, Timeline via Stack+Divider, a validated
// contact form with an async submit, and the editorial theme preset (serif display, warm paper).
// Design intent: editorial presets are *not* a recolour — the type family and radius change too, which
// is what makes a portfolio feel written rather than generated.

import React from 'react'
import { AppShell } from '@/components/shared/layouts.jsx'
import { Art, Divider, Grid, Row, Section, Stack } from '@/components/ui/layout.jsx'
import { Badge, Card } from '@/components/ui/data.jsx'
import { Button } from '@/components/ui/actions.jsx'
import { FormField, Input, Textarea } from '@/components/ui/forms.jsx'
import { Alert, LoadingSpinner } from '@/components/ui/feedback.jsx'
import { Icon } from '@/components/ui/icons.jsx'
import { useAsync, useToast } from '@/components/shared/hooks.jsx'
import { validate, validators } from '@/components/shared/lib.js'
import { projects } from '@/data/sample.js'

const TIMELINE = [
  { year: '2026', title: 'Daedalus — final year project', body: 'Agentic website generation for small open-weight models.' },
  { year: '2025', title: 'Design-systems internship', body: 'Token pipeline and accessibility audits for a product team.' },
  { year: '2024', title: 'BSc Artificial Intelligence', body: 'Started the degree; first React application shipped in week six.' },
]

export default function Portfolio() {
  const toast = useToast()
  const [form, setForm] = React.useState({ name: '', email: '', message: '' })
  const [errors, setErrors] = React.useState({})

  // An async submit with explicit loading/error state: error boundaries do not catch this, so the
  // failure has to become visible state (the knowledge base's async-error rule, in code).
  const contact = useAsync(async (payload) => {
    if (!payload.email.includes('@')) throw new Error('The address was rejected by the demo endpoint.')
    return { queued: true }
  }, [])

  function submit(event) {
    event.preventDefault()
    const next = {
      name: validate(form.name, [validators.required]),
      email: validate(form.email, [validators.required, validators.email]),
      message: validate(form.message, [validators.required, validators.minLength(10)]),
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return

    contact.run(form).then((result) => {
      if (result.ok) {
        toast.success('Message sent', 'Thanks — I usually reply within a day.')
        setForm({ name: '', email: '', message: '' })
      } else {
        toast.error('Message not sent', 'Please check the address and try again.')
      }
    })
  }

  return (
    <AppShell
      brand="Ayesha Rahman"
      links={[
        { label: 'Work', href: '#demos/portfolio', active: true },
        { label: 'Writing', href: '#demos/portfolio' },
        { label: 'About', href: '#demos/portfolio' },
        { label: 'Contact', href: '#demos/portfolio' },
      ]}
      footer={
        <Row between gap={4}>
          <span>© 2026 Ayesha Rahman</span>
          <Row gap={4}>
            <a className="dd-inline" href="#demos/portfolio"><Icon name="mail" size={15} /> Email</a>
            <a className="dd-inline" href="#demos/portfolio"><Icon name="users" size={15} /> LinkedIn</a>
          </Row>
        </Row>
      }
    >
      <Section size="roomy">
        <Grid min={20} gap={8}>
          <Stack gap={5}>
            <Badge variant="outline">Available for research collaborations</Badge>
            <h1 className="dd-display">I build interfaces that explain themselves.</h1>
            <p className="dd-lead">
              Final-year AI undergraduate working on making small language models produce software that
              people are happy to use.
            </p>
            <Row gap={3}>
              <Button size="lg" iconAfter="arrow-right">Read the case study</Button>
              <Button size="lg" variant="outline" icon="mail">Get in touch</Button>
            </Row>
          </Stack>
          <Art hue={32} emoji="🪶" label="Portrait placeholder" height={22} />
        </Grid>
      </Section>

      <Divider />

      <Section id="work" title="Selected work" subtitle="Three projects, each with a problem and a measured outcome.">
        <Grid min={16} gap={6}>
          {projects.map((p) => (
            <Card key={p.id} variant="interactive" as="article">
              <Stack gap={3}>
                <Art hue={p.hue} emoji={p.emoji} label={`${p.title} cover`} height={9} />
                <Row between>
                  <h3 className="dd-h4">{p.title}</h3>
                  <span className="dd-hint">{p.year}</span>
                </Row>
                <p className="dd-muted dd-text-sm">{p.summary}</p>
                <Row gap={2}>
                  {p.tags.map((tag) => <Badge key={tag} variant="outline">{tag}</Badge>)}
                </Row>
              </Stack>
            </Card>
          ))}
        </Grid>
      </Section>

      <Section id="about" size="tight" title="How I got here">
        <Grid min={22} gap={8}>
          <Stack gap={5} divide>
            {TIMELINE.map((entry) => (
              <Row key={entry.year} gap={5} align="flex-start">
                <span className="dd-badge dd-badge-accent" style={{ minWidth: '3.5rem', justifyContent: 'center' }}>{entry.year}</span>
                <Stack gap={1} className="dd-grow">
                  <strong>{entry.title}</strong>
                  <span className="dd-muted dd-text-sm">{entry.body}</span>
                </Stack>
              </Row>
            ))}
          </Stack>

          <Card title="Say hello" subtitle="Validated form with an async submit.">
            <form onSubmit={submit} noValidate>
              <Stack gap={4}>
                <FormField label="Your name" required htmlFor="pf-name" error={errors.name}>
                  <Input id="pf-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Jane Doe" />
                </FormField>
                <FormField label="Email" required htmlFor="pf-email" error={errors.email}>
                  <Input id="pf-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="jane@example.com" />
                </FormField>
                <FormField label="Message" required htmlFor="pf-message" error={errors.message} hint="At least 10 characters.">
                  <Textarea id="pf-message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="What would you like to build?" />
                </FormField>

                {contact.error ? (
                  <Alert variant="destructive" title="That did not send">
                    {contact.error.message} Your text is still here — nothing was lost.
                  </Alert>
                ) : null}

                <Row gap={3}>
                  <Button type="submit" loading={contact.loading} icon={contact.loading ? undefined : 'mail'}>
                    {contact.loading ? 'Sending…' : 'Send message'}
                  </Button>
                  {contact.loading ? <LoadingSpinner inline label="Sending" /> : null}
                </Row>
              </Stack>
            </form>
          </Card>
        </Grid>
      </Section>
    </AppShell>
  )
}
